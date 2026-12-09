#!/usr/bin/env bash
set -euo pipefail
BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
ROOT="$(cd "$BASE/.." && pwd -P)"
BD="$ROOT/ChamaFe_Banco_PostgreSQL_Fase1"
SQL="$BASE/database/006_gestao_contas.sql"
[[ -s "$SQL" && -f "$BD/docker-compose.yml" && -f "$BD/.env" ]] || { echo 'ERRO: SQL ou banco nao encontrado' >&2; exit 1; }
COMPOSE=(sudo docker compose --project-directory "$BD" --env-file "$BD/.env" -f "$BD/docker-compose.yml")
"${COMPOSE[@]}" exec -T db pg_isready -U chamafe -d chamafe
VERSAO="$("${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe -Atc "SELECT COUNT(*) FROM versoes_banco WHERE versao='006_gestao_contas'")"
if [[ "$VERSAO" == '1' ]]; then echo 'Fase 10 ja aplicada. Sem alteracoes.'; exit 0; fi
[[ "$VERSAO" == '0' ]] || { echo 'Falha ao verificar a versao.' >&2; exit 1; }
REQUISITO="$("${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe -Atc "SELECT COUNT(*) FROM versoes_banco WHERE versao='002_autenticacao'")"
[[ "$REQUISITO" == '1' ]] || { echo 'ERRO: falta migracao 002 de autenticacao. Nenhuma mudanca.' >&2; exit 1; }
BACKUPS="$ROOT/backups-db"
mkdir -p "$BACKUPS"
chmod 700 "$BACKUPS"
DUMP="$BACKUPS/chamafe-pre-fase10-$(date +%Y%m%d-%H%M%S).dump"
echo "Backup antes da Fase 10: $DUMP"
"${COMPOSE[@]}" exec -T db pg_dump -Fc -U chamafe -d chamafe > "$DUMP"
chmod 600 "$DUMP"
[[ -s "$DUMP" ]] || { echo 'Backup vazio; SQL nao aplicado' >&2; exit 1; }
"${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe < "$SQL"
"${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe -c "SELECT versao FROM versoes_banco WHERE versao='006_gestao_contas'"
echo 'Fase 10 aplicada. Backup preservado.'
