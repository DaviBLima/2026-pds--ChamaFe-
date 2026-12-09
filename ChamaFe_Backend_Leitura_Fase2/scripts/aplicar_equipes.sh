#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
SQL="$DIR/../database/004_equipes_escalas.sql"
BD="$HOME/Documentos/ChamaFé/ChamaFe_Banco_PostgreSQL_Fase1"
[[ -s "$SQL" && -f "$BD/docker-compose.yml" ]] || { echo 'Arquivos da Fase 5 / banco não encontrados' >&2; exit 1; }
# Não repetir mudanças se a migração já constar no banco.
VERSAO="$(cd "$BD" && sudo docker compose exec -T db psql -At -U chamafe -d chamafe -c "SELECT count(*) FROM versoes_banco WHERE versao='004_equipes_escalas'" | tr -d '[:space:]')"
if [[ "$VERSAO" == 1 ]]; then echo 'Migração 004 já aplicada. Nenhuma alteração.'; exit 0; fi
[[ "$VERSAO" == 0 ]] || { echo 'Não foi possível consultar versões do banco.' >&2; exit 1; }
echo 'Criando backup lógico do PostgreSQL antes da migração 004...'
bash "$DIR/backup_equipes.sh"
(cd "$BD" && sudo docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe) < "$SQL"
(cd "$BD" && sudo docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe -c "SELECT versao FROM versoes_banco ORDER BY aplicado_em;")
echo 'Migração 004 aplicada com sucesso.'
