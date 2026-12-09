-- ChamaFé 29: armazenamento separado de dados de saúde, com cifragem na aplicação.
-- APLICAR APENAS APÓS BACKUP REAL TESTADO, EM AMBIENTE CONTROLADO.
-- Esta migração é independente da migração candidata 010 de proveniência.
BEGIN;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao='009_auditoria_acessos_completa') THEN
    RAISE EXCEPTION 'Migração 009_auditoria_acessos_completa precisa estar aplicada';
  END IF;
  IF EXISTS (SELECT 1 FROM versoes_banco WHERE versao='011_perfil_saude_pessoa') THEN
    RAISE EXCEPTION 'Migração 011 já aplicada';
  END IF;
  IF to_regclass('public.pessoa_dados_sensiveis') IS NOT NULL OR to_regclass('public.auditoria_dados_sensiveis') IS NOT NULL THEN
    RAISE EXCEPTION 'Há tabelas de saúde preexistentes: necessária revisão antes de aplicar';
  END IF;
END $$;
CREATE TABLE pessoa_dados_sensiveis (
  pessoa_id INTEGER PRIMARY KEY REFERENCES pessoas(id) ON DELETE CASCADE,
  criptografado BYTEA NOT NULL CHECK(octet_length(criptografado) BETWEEN 16 AND 16000),
  nonce BYTEA NOT NULL CHECK(octet_length(nonce)=12),
  tag BYTEA NOT NULL CHECK(octet_length(tag)=16),
  consentimento_em TIMESTAMPTZ NOT NULL,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE auditoria_dados_sensiveis (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pessoa_id INTEGER NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  acao VARCHAR(8) NOT NULL CHECK(acao IN ('SALVAR','EXCLUIR')),
  realizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_auditoria_dados_sensiveis_pessoa ON auditoria_dados_sensiveis(pessoa_id,realizado_em DESC);
INSERT INTO versoes_banco(versao) VALUES ('011_perfil_saude_pessoa');
COMMIT;
