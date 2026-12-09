#!/usr/bin/env bash
set -euo pipefail
BD="$HOME/Documentos/ChamaFé/ChamaFe_Banco_PostgreSQL_Fase1"
cd "$BD"
sudo docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U chamafe -d chamafe <<'SQL'
SELECT versao, aplicado_em FROM versoes_banco ORDER BY aplicado_em;
SELECT tgname, tgrelid::regclass AS tabela FROM pg_trigger
WHERE tgname IN ('tg_validar_nova_escala','tg_bloquear_datas_evento_escalado',
  'tg_proteger_mentor_escalado','tg_proteger_autorizacao')
ORDER BY tgname;
SELECT count(*) AS total_escalas FROM escalas;
SELECT count(*) AS total_autorizacoes FROM autorizacoes_iniciais;
SELECT count(*) AS total_experiencias FROM experiencias;
SQL
