#!/usr/bin/env bash
set -euo pipefail

# The ubuntu-24.04 runner ships the same PostgreSQL major as docker-compose.yml.
if [[ -x /usr/lib/postgresql/16/bin/pg_ctl ]]; then
  export PATH="/usr/lib/postgresql/16/bin:$PATH"
fi
if [[ $(pg_ctl --version) != 'pg_ctl (PostgreSQL) 16.'* ]]; then
  printf '%s\n' 'CI requires PostgreSQL 16.' >&2
  exit 1
fi

cluster=$(mktemp -d "${ACADEMY_CI_PG_ROOT:-/dev/shm}/academy-ci-pg.XXXXXX")
printf '%s\n' 'academy' > "$cluster/password"
export PGHOST=127.0.0.1 PGPORT="${PGPORT:-5433}" PGUSER=academy PGPASSWORD=academy
if [[ ! "$PGPORT" =~ ^[0-9]+$ ]]; then
  printf '%s\n' 'PGPORT must be numeric.' >&2
  exit 1
fi

initdb -D "$cluster/data" --username="$PGUSER" --pwfile="$cluster/password" \
  --auth=scram-sha-256 --encoding=UTF8 --locale=C --no-instructions > /dev/null
rm "$cluster/password"

if ! pg_ctl -D "$cluster/data" -l "$cluster/server.log" \
  -o "-h $PGHOST -p $PGPORT -k ''" -w start; then
  cat "$cluster/server.log" >&2
  exit 1
fi

createdb academy
psql -X -d academy --set ON_ERROR_STOP=1 -f docker/postgres/init.sql
for database in "$@"; do
  createdb "$database"
done
