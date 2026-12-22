#!/usr/bin/env sh
set -e
cd "$(dirname "$0")/../.."
export RAILS_ENV=test E2E=1 DATABASE_URL="${E2E_DATABASE_URL:-postgresql:///easyboards_e2e}"
bin/rails db:create db:schema:load
bin/rails runner e2e/support/seed.rb
exec bin/rails server -b 127.0.0.1 -p "${E2E_PORT:-3001}" -P tmp/pids/e2e.pid
