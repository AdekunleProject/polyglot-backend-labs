#!/usr/bin/env bash
# Installs the Chat API on the EKS cluster, checks it, rehearses a bad release and rolls it back.
# Usage: SUPERADMIN_EMAIL=you@example.com SUPERADMIN_PASSWORD=... scripts/deploy-rehearsal.sh <commit-sha>
# Needs kubectl pointed at the chat-eks cluster, plus helm and curl. Writes deploy-rehearsal.log.
set -euo pipefail
cd "$(dirname "$0")/.."

TAG="${1:?usage: scripts/deploy-rehearsal.sh <commit-sha>}"
: "${SUPERADMIN_EMAIL:?set SUPERADMIN_EMAIL}"
: "${SUPERADMIN_PASSWORD:?set SUPERADMIN_PASSWORD}"
for t in kubectl helm curl; do command -v "$t" >/dev/null || { echo "Missing tool: $t"; exit 1; }; done

CTX="$(kubectl config current-context)"
case "$CTX" in *chat-eks*) ;; *) echo "Refusing: kubectl context is '$CTX', not chat-eks."; exit 1;; esac

exec > >(tee deploy-rehearsal.log) 2>&1
echo "== $(date -u +%FT%TZ)  context: $CTX  image tag: $TAG"

check() {
  kubectl port-forward svc/chat-api 3000:3000 >/dev/null 2>&1 &
  local pf=$!
  sleep 5
  echo "-- /health"; curl -fsS http://localhost:3000/health; echo
  echo "-- /ready";  curl -fsS http://localhost:3000/ready; echo
  echo "-- /users/me without a token (expect 401)"
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/users/me)" = "401" ] || { echo "Expected 401"; kill "$pf" 2>/dev/null || true; exit 1; }
  kill "$pf" 2>/dev/null || true
  wait "$pf" 2>/dev/null || true
}

echo "== 1. metrics-server (needed by the autoscaler)"
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl -n kube-system rollout status deployment/metrics-server --timeout=180s

echo "== 2. Secret"
scripts/create-secret.sh

echo "== 3. Install"
helm upgrade --install chat helm/chat --set image.tag="$TAG" --wait --timeout 8m
kubectl get pods
echo "-- migration log from the first API pod"
kubectl logs deploy/chat-api -c migrate --tail=20 || true
check

GOOD="$(helm list --filter '^chat$' | awk 'NR==2{print $3}')"
echo "Last good revision: $GOOD"

echo "== 4. Bad release on purpose (expected to fail)"
if helm upgrade chat helm/chat --set image.tag=thisdoesnotexist --wait --timeout 90s; then
  echo "Unexpected: the bad release succeeded."; exit 1
else
  echo "Bad release failed as expected."
fi
kubectl get pods
helm history chat

echo "== 5. Roll back to revision $GOOD"
helm rollback chat "$GOOD" --wait
kubectl get pods
helm history chat
check

echo "== Done. Destroy the cluster now: helm uninstall chat && (cd terraform && terraform destroy)"
