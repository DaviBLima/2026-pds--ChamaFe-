-- ChamaFé: auditoria de criação de contas e concessão de coordenações.
-- Complementa a migração 006; não exclui contas, vínculos ou dados históricos.
BEGIN;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao = '006_gestao_contas') THEN
    RAISE EXCEPTION 'A migração 006_gestao_contas deve estar aplicada';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'auditoria_acessos'::regclass
      AND conname = 'auditoria_acessos_operacao_check' AND contype = 'c'
  ) THEN
    RAISE EXCEPTION 'Restrição de auditoria diferente da estrutura esperada. Pare e revise.';
  END IF;
END $$;

ALTER TABLE auditoria_acessos
  DROP CONSTRAINT auditoria_acessos_operacao_check;
ALTER TABLE auditoria_acessos
  ADD CONSTRAINT auditoria_acessos_operacao_check CHECK (
    operacao IN ('DESATIVAR', 'REATIVAR', 'REMOVER_VINCULO',
                 'CRIAR_CONTA', 'ATRIBUIR_VINCULO')
  );

INSERT INTO versoes_banco(versao)
VALUES ('009_auditoria_acessos_completa') ON CONFLICT DO NOTHING;
COMMIT;
