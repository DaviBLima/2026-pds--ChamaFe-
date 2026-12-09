#!/usr/bin/env bash
set -euo pipefail
BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
ROOT="$(cd "$BASE/.." && pwd -P)"
DB="$ROOT/ChamaFe_Banco_PostgreSQL_Fase1"
SQL="$BASE/database/005_modulos_operacionais.sql"
if [ ! -s "$SQL" ]; then echo 'ERRO: SQL da Fase 6 não encontrado.' >&2; exit 1; fi
if [ ! -f "$DB/docker-compose.yml" ]; then echo 'ERRO: pasta do banco não encontrada.' >&2; exit 1; fi
if [ ! -f "$DB/.env" ]; then echo 'ERRO: .env do banco não encontrado.' >&2; exit 1; fi
COMPOSE=(sudo docker compose --project-directory "$DB" --env-file "$DB/.env" -f "$DB/docker-compose.yml")
if ! "${COMPOSE[@]}" exec -T db pg_isready -U chamafe -d chamafe; then echo 'ERRO: banco indisponível' >&2; exit 1; fi
VER=$("${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe -Atc "SELECT count(*) FROM versoes_banco WHERE versao='005_modulos_operacionais'")
if [[ "$VER" == "1" ]]; then echo 'Fase 6 já aplicada.'; exit 0; fi
# Backup é obrigatório; a migração altera triggers de estoque e verificações de vagas.
BKP="$ROOT/backups-db"
mkdir -p "$BKP" && chmod 700 "$BKP"
DUMP="$BKP/chamafe-pre-fase6-$(date +%Y%m%d-%H%M%S).dump"
echo "Gerando backup: $DUMP"
"${COMPOSE[@]}" exec -T db pg_dump -Fc -U chamafe -d chamafe > "$DUMP"
chmod 600 "$DUMP"
if [ ! -s "$DUMP" ]; then echo 'ERRO: backup vazio; migração cancelada' >&2; exit 1; fi
echo 'Aplicando migração Fase 6...'
"${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe < "$SQL"
echo 'Verificando migração...'
"${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe -c "SELECT versao,aplicado_em FROM versoes_banco WHERE versao='005_modulos_operacionais'"
echo 'Migração concluída. Backup mantido em arquivo privado.'
