#!/usr/bin/env bash
set -euo pipefail
umask 077
BD="$HOME/Documentos/ChamaFé/ChamaFe_Banco_PostgreSQL_Fase1"
DESTINO="$HOME/Documentos/ChamaFé/backups-db"
[[ -f "$BD/docker-compose.yml" ]] || { echo 'Banco PostgreSQL Fase 1 não localizado.' >&2; exit 1; }
mkdir -p "$DESTINO"
BACKUP="$DESTINO/chamafe-antes-fase5-$(date +%Y%m%d-%H%M%S).dump"
# Redirecionamento local: arquivo binário nunca é transmitido ao navegador.
if (cd "$BD" && sudo docker compose exec -T db pg_dump -Fc --no-owner --no-acl -U chamafe -d chamafe) > "$BACKUP"; then
  if [[ -s "$BACKUP" ]]; then
    chmod 600 "$BACKUP"
    echo "BACKUP DO BANCO: $BACKUP"
  else
    rm -f "$BACKUP"
    echo 'Backup vazio; a migração não será aplicada.' >&2; exit 1
  fi
else
  rm -f "$BACKUP"
  echo 'Backup falhou; a migração não será aplicada.' >&2; exit 1
fi
