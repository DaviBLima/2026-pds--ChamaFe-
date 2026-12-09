#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -t 0 ]]; then echo 'Execute em um terminal interativo para ocultar a senha.' >&2; exit 1; fi
read -r -p 'E-mail do Administrador Geral: ' EMAIL
read -r -s -p 'Senha (mínimo 12 caracteres): ' SENHA
printf '\n'
if [[ ${#SENHA} -lt 12 ]]; then echo 'Senha muito curta.' >&2; exit 1; fi
CHAMAFE_ADMIN_EMAIL="$EMAIL" CHAMAFE_ADMIN_SENHA="$SENHA" node dist/criar-admin.js
unset SENHA
