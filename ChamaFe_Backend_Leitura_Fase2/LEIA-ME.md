# ChamaFé — Fase 2: API NestJS + Prisma (somente leitura)

Este pacote é um backend independente, que lê o banco PostgreSQL **já existente**.
Não altera frontend, dados de teste, tabelas, views, triggers ou volume Docker.
A API usa Prisma 7 (adapter `pg`) e NestJS 11.

## Requisitos

- Banco da Fase 1 funcionando (seu teste `001_schema_inicial` já passou).
- Docker Compose ativo no Fedora; banco em `127.0.0.1:55432`.
- Node.js compatível com Prisma 7. Verifique `node -v` e `npm -v`.
  Preferencialmente Node.js 22 LTS atualizado; Prisma 7 suporta as linhas
  20.19+, 22.12+ e 24+ conforme documentação de requisitos, mas versões
  específicas podem exigir patches mais recentes.
- Internet para baixar pacotes com `npm install`.

## Instalação (sem sudo no npm)

Extraia o pacote como pasta independente, ao lado de `frontend` e do banco:

```bash
cd ~/Documentos/ChamaFé
unzip -o ~/Downloads/ChamaFe_Backend_Leitura_Fase2.zip
cd ChamaFe_Backend_Leitura_Fase2
python3 scripts/configurar_env.py
npm install
npm run prisma:generate
npm run build
npm run dev
```

`configurar_env.py` busca a senha no `.env` do banco existente e cria o `.env`
do backend em modo privado (0600), sem mostrar a senha. Ele não sobrescreve
um arquivo existente.

Se desejar mapear todas as tabelas existentes no Prisma, você pode executar
`npm run prisma:pull` **antes** de `npm run prisma:generate`. `db pull` apenas
lê o esquema e atualiza o arquivo local `prisma/schema.prisma`.

**NÃO EXECUTE** `prisma db push`, `prisma migrate dev` nem `prisma migrate reset`
nessa base inicial: a estrutura já foi criada por SQL e contém triggers,
views e checks que precisam ser preservados. Também não use
`docker compose down -v`.

## Verificação

Em outro terminal:

```bash
curl -s http://127.0.0.1:3001/api/health
curl -s http://127.0.0.1:3001/api/tipos-evento
curl -s http://127.0.0.1:3001/api/eventos
curl -s http://127.0.0.1:3001/api/servos/aptidao
curl -s 'http://127.0.0.1:3001/api/experiencias/ranking'
curl -s 'http://127.0.0.1:3001/api/equipes/escalas'
```

Consulta filtrada: `curl -s 'http://127.0.0.1:3001/api/experiencias/ranking?tipoEventoId=1'`

As consultas retornam apenas dados de demonstração atualmente carregados
no PostgreSQL — **não** as informações do `localStorage` do frontend.

## Segurança e limites da fase

- API **somente GET**, sem rotas de gravação.
- Escuta apenas em `127.0.0.1:3001` e permite CORS do frontend local.
- Não retorna CPF, e-mail, telefone ou dados de saúde.
- Ainda **não tem autenticação**: não exponha a porta ao público, rede local,
  túnel ou servidor externo, nem use registros reais nesse estágio.
- `src/generated/prisma` é gerado localmente e não está no ZIP.
- `prisma.config.ts` aponta para o banco existente, mas nenhuma migração é aplicada.
- O instalador npm precisa de acesso à internet. Os arquivos desta entrega foram
  inspecionados estaticamente; a instalação de dependências não pôde ser executada
  aqui, portanto a compilação final deve ser confirmada no seu Fedora.

## Próxima etapa

Após validar essas leituras, implementar autenticação/autorização e uma API
controlada de escrita para Pessoas e Eventos; então substituir gradualmente
as chamadas a `localStorage` no React.
