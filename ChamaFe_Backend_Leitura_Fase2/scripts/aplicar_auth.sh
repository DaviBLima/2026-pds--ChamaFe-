#!/usr/bin/env bash
set -euo pipefail
# Não altera dados existentes; não usa down -v, DROP DATABASE ou migração reset.
BASE="${CHAMAFE_BASE:-$HOME/Documentos/ChamaFé/ChamaFe_Banco_PostgreSQL_Fase1}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$BASE"
COMPOSE=(docker compose)
if ! docker info >/dev/null 2>&1; then COMPOSE=(sudo docker compose); fi
"${COMPOSE[@]}" exec -T db pg_isready -U chamafe -d chamafe >/dev/null
VERSAO="$("${COMPOSE[@]}" exec -T db psql -U chamafe -d chamafe -Atqc "SELECT count(*) FROM versoes_banco WHERE versao='002_autenticacao'" | tr -d '\r')"
if [[ "$VERSAO" == 1 ]]; then
  echo '002_autenticacao já aplicada, sem alterações.'
  exit 0
fi
"${COMPOSE[@]}" exec -T db psql -v ON_ERROR_STOP=1 -U chamafe -d chamafe < "$SCRIPT_DIR/../database/002_autenticacao.sql"
echo 'Migração 002_autenticacao aplicada.'
