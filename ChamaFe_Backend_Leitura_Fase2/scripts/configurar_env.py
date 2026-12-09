#!/usr/bin/env python3
"""Cria .env do backend lendo senha do Compose sem imprimir seu conteúdo."""
from pathlib import Path
from urllib.parse import quote
import os

projeto = Path(__file__).resolve().parents[1]
banco = Path.home() / 'Documentos' / 'ChamaFé' / 'ChamaFe_Banco_PostgreSQL_Fase1' / '.env'
destino = projeto / '.env'
if destino.exists():
    print('Arquivo .env do backend já existe; não foi alterado.')
    raise SystemExit(0)
if not banco.is_file():
    raise SystemExit(f'ERRO: .env do PostgreSQL não encontrado em {banco}')
senha = None
for linha in banco.read_text(encoding='utf-8').splitlines():
    if linha.startswith('CHAMAFE_DB_PASSWORD='):
        senha = linha.partition('=')[2].strip().strip('"').strip("'")
        break
if not senha:
    raise SystemExit('ERRO: CHAMAFE_DB_PASSWORD ausente; nenhum arquivo criado.')
if '\n' in senha or '\r' in senha:
    raise SystemExit('ERRO: senha contém quebra de linha.')
url = f'postgresql://chamafe:{quote(senha, safe="")}@127.0.0.1:55432/chamafe?schema=public'
fd = os.open(destino, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
with os.fdopen(fd, 'w', encoding='utf-8') as arquivo:
    arquivo.write('DATABASE_URL="' + url + '"\nAPI_PORT=3001\n')
print('Conexão do backend configurada em .env (senha não exibida).')
