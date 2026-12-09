-- Fase 4. Auditoria de operações administrativas.
-- Não remove dados nem redefine tabelas anteriores.
BEGIN;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao='002_autenticacao') THEN
    RAISE EXCEPTION 'Migração 002_autenticacao precisa estar aplicada';
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS auditoria_operacoes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  entidade VARCHAR(30) NOT NULL CHECK (entidade IN ('pessoas','eventos','servos')),
  entidade_id INTEGER NOT NULL,
  acao VARCHAR(12) NOT NULL CHECK (acao IN ('CRIAR','EDITAR','EXCLUIR')),
  realizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  resumo JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS ix_auditoria_operacoes ON auditoria_operacoes(entidade,entidade_id,realizado_em DESC);
INSERT INTO versoes_banco(versao) VALUES ('003_auditoria_cadastros') ON CONFLICT DO NOTHING;
COMMIT;
