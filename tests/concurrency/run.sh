#!/usr/bin/env bash
set -euo pipefail

# This entrypoint is intentionally restricted to disposable GitHub Actions checkouts.
if [[ "${GITHUB_ACTIONS:-}" != "true" || -z "${RUNNER_TEMP:-}" ]]; then
  echo "Run this suite only in a disposable CI checkout."
  exit 1
fi

root="$(pwd)"
scratch="$(mktemp -d "$RUNNER_TEMP/iteacher-concurrency.XXXXXX")"
pids=()
cleanup() {
  local status=$?
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  for pid in "${pids[@]}"; do wait "$pid" 2>/dev/null || true; done
  if [[ "$status" != 0 ]]; then
    for log in "$scratch"/server-*.log; do
      if [[ -f "$log" ]]; then tail -n 25 "$log"; fi
    done
  fi
  rm -rf "$scratch"
}
trap cleanup EXIT

if [[ -e .env ]]; then
  echo "Refusing to overwrite an existing .env."
  exit 1
fi
cp .env.example .env
export APP_ENV=testing APP_DEBUG=false DB_CONNECTION=sqlite
export DB_DATABASE="$scratch/iteacher-concurrency.sqlite"
export DB_BUSY_TIMEOUT=5000 CACHE_STORE=array SESSION_DRIVER=array QUEUE_CONNECTION=sync BCRYPT_ROUNDS=4
export ADMIN_EMAIL=admin@concurrency.test
export ADMIN_PASSWORD="$(openssl rand -hex 24)"
echo "::add-mask::$ADMIN_PASSWORD"
touch "$DB_DATABASE"
php artisan key:generate
php artisan migrate --seed --force

for port in 8111 8112 8113 8114; do
  (
    cd "$root/public"
    exec php -S "127.0.0.1:$port" "$root/vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php"
  ) > "$scratch/server-$port.log" 2>&1 &
  pids+=("$!")
done
for port in 8111 8112 8113 8114; do
  for attempt in {1..30}; do
    if curl --silent --fail "http://127.0.0.1:$port/up" > /dev/null; then break; fi
    sleep 1
  done
  curl --silent --fail "http://127.0.0.1:$port/up" > /dev/null
done
echo "Four independent PHP server processes are ready."
node tests/concurrency/regression.mjs
