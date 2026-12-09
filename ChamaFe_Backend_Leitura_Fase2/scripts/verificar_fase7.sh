#!/usr/bin/env bash
# Testa pré-requisitos e se as novas rotas rejeitam requisições sem sessão.
# Não altera o banco nem transmite credenciais.
set -euo pipefail
ROOT="$HOME/Documentos/ChamaFé"
DB="$ROOT/ChamaFe_Banco_PostgreSQL_Fase1"
BACK="$ROOT/ChamaFe_Backend_Leitura_Fase2"
if [[ ! -f "$DB/.env" || ! -f "$DB/docker-compose.yml" ]]; then
  echo 'ERRO: banco PostgreSQL não encontrado.' >&2; exit 1
fi
if [[ ! -f "$BACK/src/gestao/gestao.controller.ts" ]]; then
  echo 'ERRO: Fase 6 não instalada no backend.' >&2; exit 1
fi
COMPOSE=(sudo docker compose --project-directory "$DB" --env-file "$DB/.env" -f "$DB/docker-compose.yml")
VERSAO=$("${COMPOSE[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe -Atc \
  "SELECT count(*) FROM versoes_banco WHERE versao='005_modulos_operacionais'")
if [[ "$VERSAO" != '1' ]]; then
  echo 'ERRO: migração 005_modulos_operacionais não aplicada. Conclua a Fase 6 primeiro.' >&2; exit 1
fi
echo 'OK: migração 005_modulos_operacionais aplicada.'
if [[ ! -f "$BACK/src/pessoa/autoatendimento.controller.ts" ]]; then
  echo 'Fase 7 ainda não está instalada. Verificação de pré-requisitos concluída.'; exit 0
fi
STATUS=$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:3001/api/health || true)
if [[ "$STATUS" != '200' ]]; then
  echo 'API não está respondendo em 127.0.0.1:3001. Inicie o backend e repita o teste.' >&2; exit 1
fi
for ROTA in '/api/pessoa/auto/perfil' '/api/pessoa/auto/inscricoes'; do
  STATUS=$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:3001$ROTA")
  if [[ "$STATUS" != '401' ]]; then
    echo "ERRO de segurança: $ROTA sem sessão retornou HTTP $STATUS, esperado 401." >&2; exit 1
  fi
  echo "OK: $ROTA exige autenticação (401)."
done
STATUS=$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' -X PATCH \
  -H 'X-ChamaFe-Request: 1' -H 'Content-Type: application/json' \
  -d '{"senhaAtual":"x","senhaNova":"y"}' http://127.0.0.1:3001/api/conta/senha)
if [[ "$STATUS" != '401' ]]; then
  echo "ERRO de segurança: /api/conta/senha sem sessão retornou $STATUS, esperado 401." >&2; exit 1
fi
echo 'OK: /api/conta/senha exige autenticação (401).'
echo 'Verificações básicas concluídas. Testes dos três perfis no navegador ainda são necessários.'
