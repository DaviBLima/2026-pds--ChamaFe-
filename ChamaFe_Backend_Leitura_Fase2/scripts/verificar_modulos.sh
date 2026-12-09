#!/usr/bin/env bash
set -euo pipefail
BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
DB="$(cd "$BASE/../ChamaFe_Banco_PostgreSQL_Fase1" && pwd -P)"
COMPOSE=(sudo docker compose --project-directory "$DB" --env-file "$DB/.env" -f "$DB/docker-compose.yml")
"${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe <<'SQL'
SELECT versao FROM versoes_banco ORDER BY aplicado_em;
SELECT count(*) AS inscricoes FROM campistas;
SELECT count(*) AS celulas FROM celulas;
SELECT count(*) AS movimentacoes FROM movimentacoes_material;
SELECT count(*) AS materiais_com_saldo_negativo FROM vw_estoque_materiais WHERE saldo < 0;
SELECT tgname FROM pg_trigger WHERE tgrelid='movimentacoes_material'::regclass AND tgname='tg_chamafe_controlar_estoque';
SQL
