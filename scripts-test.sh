#!/usr/bin/env bash
# Valida as migrações em um Postgres local descartável (precisa do usuário "postgres").
set -e
BIN=/usr/lib/postgresql/16/bin; W=/tmp/pgt; D=$W/data
rm -rf $W; mkdir -p $W/sql; cp supabase/migrations/*.sql tests/db/*.sql $W/sql/; chown -R postgres $W; chmod -R a+rX $W
su postgres -c "$BIN/initdb -D $D >/dev/null && $BIN/pg_ctl -D $D -o '-p 54399 -k $W' -l $W/log -w start >/dev/null"
trap 'su postgres -c "$BIN/pg_ctl -D $D -m immediate stop >/dev/null"' EXIT
run() { su postgres -c "psql -h $W -p 54399 -U postgres -v ON_ERROR_STOP=1 -q postgres -f $W/sql/$1"; }
run stubs.sql
for f in supabase/migrations/*.sql; do run $(basename $f); done
[ -f tests/db/test.sql ] && run test.sql
echo "DB OK"
