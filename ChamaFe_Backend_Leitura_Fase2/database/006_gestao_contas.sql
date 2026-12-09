-- ChamaFe Fase 10: trilha de auditoria exclusiva para administracao de acessos.
-- Sem alteracao/destruicao das tabelas existentes.
BEGIN;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao='002_autenticacao') THEN
    RAISE EXCEPTION 'Aplique primeiro a migracao 002_autenticacao (Fase 3)';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS auditoria_acessos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ator_usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  alvo_usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  evento_id INTEGER REFERENCES eventos(id) ON DELETE SET NULL,
  operacao VARCHAR(20) NOT NULL CHECK (operacao IN ('DESATIVAR','REATIVAR','REMOVER_VINCULO')),
  realizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_auditoria_acessos_realizado ON auditoria_acessos(realizado_em DESC);
CREATE INDEX IF NOT EXISTS ix_auditoria_acessos_alvo ON auditoria_acessos(alvo_usuario_id, realizado_em DESC);
INSERT INTO versoes_banco(versao) VALUES ('006_gestao_contas') ON CONFLICT DO NOTHING;
COMMIT;
