#!/usr/bin/env bash
# Creates the Kubernetes Secret the Helm chart expects. Nothing is written to Git.
# Usage: SUPERADMIN_EMAIL=you@example.com SUPERADMIN_PASSWORD=... scripts/create-secret.sh [namespace]
set -euo pipefail
NS="${1:-default}"
: "${SUPERADMIN_EMAIL:?set SUPERADMIN_EMAIL}"
: "${SUPERADMIN_PASSWORD:?set SUPERADMIN_PASSWORD}"

rand() { head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
DB_PASSWORD="$(rand)"
REDIS_PASSWORD="$(rand)"
TMP="$(mktemp)"; trap 'rm -f "$TMP"' EXIT
cat > "$TMP" <<EOT
DB_PASSWORD=$DB_PASSWORD
REDIS_PASSWORD=$REDIS_PASSWORD
REDIS_URL=redis://:$REDIS_PASSWORD@chat-redis:6379
JWT_SECRET=$(rand)$(rand)
JWT_REFRESH_SECRET=$(rand)$(rand)
TWO_FACTOR_KEY=$(rand)
SUPERADMIN_EMAIL=$SUPERADMIN_EMAIL
SUPERADMIN_PASSWORD=$SUPERADMIN_PASSWORD
EOT
kubectl create secret generic chat-secrets -n "$NS" --from-env-file="$TMP" \
  --dry-run=client -o yaml | kubectl apply -f -
echo "Secret chat-secrets applied in namespace $NS"
