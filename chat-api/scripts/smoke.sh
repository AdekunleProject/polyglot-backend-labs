#!/usr/bin/env bash
# End-to-end check: builds the production image, starts PostgreSQL and Redis, runs the
# migration script twice at the same time (as two pods would), starts the API and calls it.
# Uses throw-away random secrets and uncommon ports. Needs Docker and curl.
set -euo pipefail
cd "$(dirname "$0")/.."

rand() { head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
NET=chatsmoke
IMAGE=chat-api:smoke
DBPASS="$(rand)"
PORT=13002
DBENV=(-e DB_HOST=pg -e DB_PORT=5432 -e DB_USER=chat -e DB_PASSWORD="$DBPASS" -e DB_NAME=chat)

cleanup() {
  docker rm -f chatsmoke-api chatsmoke-pg chatsmoke-redis chatsmoke-m1 chatsmoke-m2 >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
}
trap cleanup EXIT
cleanup
fail() { echo "FAIL: $1"; docker logs chatsmoke-api 2>&1 | tail -40; exit 1; }

echo "==> building the production image"
docker build -t "$IMAGE" .
docker network create "$NET" >/dev/null

echo "==> starting PostgreSQL and Redis"
docker run -d --name chatsmoke-pg --network "$NET" --network-alias pg \
  -e POSTGRES_USER=chat -e POSTGRES_PASSWORD="$DBPASS" -e POSTGRES_DB=chat postgres:16-alpine >/dev/null
docker run -d --name chatsmoke-redis --network "$NET" --network-alias redis redis:7-alpine >/dev/null
for _ in $(seq 1 30); do docker exec chatsmoke-pg pg_isready -U chat -d chat >/dev/null 2>&1 && break; sleep 2; done

echo "==> two migration runs at the same time"
docker run -d --name chatsmoke-m1 --network "$NET" "${DBENV[@]}" "$IMAGE" node scripts/migrate.cjs >/dev/null
docker run -d --name chatsmoke-m2 --network "$NET" "${DBENV[@]}" "$IMAGE" node scripts/migrate.cjs >/dev/null
[ "$(docker wait chatsmoke-m1)" = "0" ] || { docker logs chatsmoke-m1; fail "first migration run"; }
[ "$(docker wait chatsmoke-m2)" = "0" ] || { docker logs chatsmoke-m2; fail "second migration run"; }
docker logs chatsmoke-m1 | tail -1
docker logs chatsmoke-m2 | tail -1

echo "==> starting the API (migrations off, as in the chart)"
docker run -d --name chatsmoke-api --network "$NET" -p "$PORT:3000" "${DBENV[@]}" \
  -e RUN_MIGRATIONS=false -e REDIS_URL=redis://redis:6379 \
  -e JWT_SECRET="$(rand)$(rand)" -e JWT_REFRESH_SECRET="$(rand)$(rand)" "$IMAGE" >/dev/null
for _ in $(seq 1 30); do curl -fsS "http://127.0.0.1:$PORT/health" >/dev/null 2>&1 && break; sleep 2; done

echo "==> /health"
curl -fsS "http://127.0.0.1:$PORT/health" | grep -q '"ok"' || fail "/health"
echo "==> /ready (PostgreSQL reachable)"
curl -fsS "http://127.0.0.1:$PORT/ready" | grep -q '"ready"' || fail "/ready"
echo "==> a protected route without a token is rejected"
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/users/me")" = "401" ] || fail "/users/me without a token"
echo "==> API docs are off in production"
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/docs")" = "404" ] || fail "/docs should be 404"

echo
echo "SMOKE TEST PASSED"
