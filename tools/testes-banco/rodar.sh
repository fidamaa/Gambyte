#!/usr/bin/env bash
# Testes de segurança do banco num Postgres local descartável. Não fala com o Supabase.
# Uso (Git Bash): bash tools/testes-banco/rodar.sh [última migração, ex.: 0016]
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN="${PGBIN:-/c/Program Files/PostgreSQL/18/bin}"; PORTA=54398; ATE="${1:-9999}"
export PGCLIENTENCODING=UTF8
D="$(mktemp -d)"; W="$(cygpath -m "$D" 2>/dev/null || echo "$D")"
trap '"$BIN/pg_ctl" -D "$W/pg" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
"$BIN/initdb" -D "$W/pg" -U postgres -A trust -E UTF8 --no-locale >/dev/null
"$BIN/pg_ctl" -D "$W/pg" -o "-p $PORTA -c listen_addresses=127.0.0.1" -l "$W/log" -w start >/dev/null
sql() { "$BIN/psql" -X -h 127.0.0.1 -p $PORTA -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
sql -f tools/testes-banco/base.sql
for m in supabase/migrations/*.sql; do
  n="$(basename "$m")"; [[ "${n%%_*}" > "$ATE" ]] && continue
  sql -f "$m" 2>&1 | grep -v "NOTICE" || true
done
if [ -n "${EXTRA:-}" ]; then sql -f "$EXTRA"; fi
sql -f tools/testes-banco/ataques.sql | tee "$D/saida" | grep -v "^$"
if [[ ! "0019" > "$ATE" ]]; then sql -f tools/testes-banco/demo.sql | tee -a "$D/saida" | grep -v "^$"; fi
if [[ ! "0020" > "$ATE" ]]; then sql -f supabase/migrations/0020_visitantes_unicos.sql 2>&1 | grep -v "NOTICE" || true; sql -f tools/testes-banco/unicos.sql | tee -a "$D/saida" | grep -v "^$"; fi
! grep -q "PASSOU" "$D/saida"
