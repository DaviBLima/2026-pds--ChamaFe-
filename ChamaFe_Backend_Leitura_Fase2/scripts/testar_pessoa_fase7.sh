#!/usr/bin/env bash
# Teste REAL das rotas de leitura e isolamento do perfil Pessoa.
# Não cria, altera nem exclui dados. A senha não aparece no terminal.
set -euo pipefail
API='http://127.0.0.1:3001/api'
DIR=$(mktemp -d)
chmod 700 "$DIR"
trap 'rm -rf "$DIR"' EXIT
umask 077
printf 'E-mail de uma conta de teste com perfil PESSOA: '
IFS= read -r EMAIL
IFS= read -rs -p 'Senha: ' SENHA
printf '\n'
# JSON por Python evita problemas com aspas/caracteres especiais na senha.
# Não gravamos a senha em disco.
CORPO=$(printf '%s\n%s\n' "$EMAIL" "$SENHA" | python3 -c   'import json,sys; a=sys.stdin.read().splitlines(); print(json.dumps({"email":a[0],"senha":a[1]}))')
unset SENHA
STATUS=$(printf '%s' "$CORPO" | curl --max-time 10 -sS -c "$DIR/cookies" -o "$DIR/login.json" -w '%{http_code}' \
  -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -H 'X-ChamaFe-Request: 1' --data-binary @-)
unset CORPO
if [[ "$STATUS" != '200' ]]; then
  echo "Falha no login da conta de teste (HTTP $STATUS)." >&2; exit 1
fi
PAPEL=$(python3 - "$DIR/login.json" <<'PY'
import json,sys
print(json.load(open(sys.argv[1],encoding='utf-8')).get('usuario',{}).get('papel',''))
PY
)
if [[ "$PAPEL" != 'PESSOA' ]]; then
  echo "Conta de teste não é do perfil PESSOA. Perfil retornado: $PAPEL" >&2; exit 1
fi
for ROTA in '/pessoa/auto/perfil' '/pessoa/auto/eventos' '/pessoa/auto/inscricoes'; do
  STATUS=$(curl --max-time 10 -sS -b "$DIR/cookies" -o /dev/null -w '%{http_code}' "$API$ROTA")
  if [[ "$STATUS" != '200' ]]; then
    echo "Falha: $ROTA retornou $STATUS, esperado 200." >&2; exit 1
  fi
  echo "OK: $ROTA (200)"
done
STATUS=$(curl --max-time 10 -sS -b "$DIR/cookies" -o /dev/null -w '%{http_code}' "$API/gestao/celulas")
if [[ "$STATUS" != '403' ]]; then
  echo "ALERTA: /gestao/celulas com perfil Pessoa retornou $STATUS; esperado 403." >&2; exit 1
fi
echo 'OK: acesso administrativo proibido para Pessoa (403).'
# Encerra a sessão temporária usada pelo teste.
curl --max-time 10 -sS -o /dev/null -b "$DIR/cookies" -X POST \
  -H 'Content-Type: application/json' -H 'X-ChamaFe-Request: 1' \
  -d '{}' "$API/auth/logout" || true
echo 'Teste de leitura autenticada e isolamento concluído. Nenhuma inscrição foi alterada.'
