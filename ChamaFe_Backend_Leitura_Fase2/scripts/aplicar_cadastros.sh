#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
SQL="$SCRIPT_DIR/../database/003_auditoria_cadastros.sql"
DB_DIR="$HOME/Documentos/ChamaFé/ChamaFe_Banco_PostgreSQL_Fase1"
if [[ ! -s "$SQL" ]]; then echo 'ERRO: não encontrei a migração 003' >&2; exit 1; fi
if [[ ! -f "$DB_DIR/docker-compose.yml" ]]; then echo 'ERRO: não encontrei a Fase 1 do banco' >&2; exit 1; fi
(cd "$DB_DIR" && sudo docker compose exec -T db psql -v ON_ERROR_STOP=1 -U chamafe -d chamafe) < "$SQL"
(cd "$DB_DIR" && sudo docker compose exec -T db psql -v ON_ERROR_STOP=1 -U chamafe -d chamafe -c "SELECT versao FROM versoes_banco ORDER BY aplicado_em;")
echo 'Fase 4: migração aplicada, sem exclusão de dados.'
