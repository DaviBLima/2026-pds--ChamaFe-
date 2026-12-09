#!/usr/bin/env bash
set -euo pipefail
BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
BD="$(cd "$BASE/.." && pwd -P)/ChamaFe_Banco_PostgreSQL_Fase1"
[[ -f "$BD/docker-compose.yml" ]] || { echo 'Banco nao encontrado.' >&2; exit 1; }
(cd "$BD" && sudo docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe) <<'SQL'
SELECT versao FROM versoes_banco WHERE versao IN ('002_autenticacao','005_modulos_operacionais','006_gestao_contas') ORDER BY versao;
SELECT papel, ativo, COUNT(*) FROM usuarios GROUP BY papel, ativo ORDER BY papel, ativo;
SELECT COUNT(*) AS operacoes_auditadas FROM auditoria_acessos;
SQL
# Verifica apenas que a rota existe e bloqueia usuario nao autenticado.
for rota in admin/usuarios/estado admin/coordenacoes/remover admin/auditoria-acessos; do
  metodo='GET'; [[ "$rota" != 'admin/auditoria-acessos' ]] && metodo='POST'
  if [[ "$metodo" == 'POST' ]]; then
    status="$(curl -sS -o /dev/null -w '%{http_code}' -X POST \
      -H 'Content-Type: application/json' -H 'X-ChamaFe-Request: 1' \
      --data '{}' "http://127.0.0.1:3001/api/$rota" || true)"
  else
    status="$(curl -sS -o /dev/null -w '%{http_code}' "http://127.0.0.1:3001/api/$rota" || true)"
  fi
  echo "$rota sem autenticacao: HTTP $status (esperado 401)"
  [[ "$status" == '401' ]] || { echo 'ATENCAO: API fora do ar ou resposta inesperada. Verifique antes de liberar usuarios.' >&2; exit 1; }
done
