-- ChamaFe 3.7 - alteracao auditada de perfil, sem recriar conta.
-- Aplique separadamente em HOMOLOGACAO e no banco que cada backend utiliza.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
BEGIN
 IF to_regclass('public.usuarios') IS NULL OR
    to_regclass('public.auditoria_acessos') IS NULL OR
    to_regclass('public.coordenacoes_evento') IS NULL OR
    to_regclass('public.coordenacoes_areas') IS NULL OR
    to_regclass('public.sessoes_usuarios') IS NULL OR
    to_regclass('public.versoes_banco') IS NULL THEN
   RAISE EXCEPTION 'Esquema base ou atualizacao 3.6 ausente. Migracao nao aplicada';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao='009_auditoria_acessos_completa') THEN
   RAISE EXCEPTION 'Migracao 009_auditoria_acessos_completa pendente';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint
   WHERE conrelid='public.auditoria_acessos'::regclass
     AND conname='auditoria_acessos_operacao_check' AND contype='c') THEN
   RAISE EXCEPTION 'Restricao de auditoria inesperada';
 END IF;
END $$;
ALTER TABLE auditoria_acessos ADD COLUMN IF NOT EXISTS papel_anterior VARCHAR(20);
ALTER TABLE auditoria_acessos ADD COLUMN IF NOT EXISTS papel_novo VARCHAR(20);
ALTER TABLE auditoria_acessos DROP CONSTRAINT auditoria_acessos_operacao_check;
ALTER TABLE auditoria_acessos ADD CONSTRAINT auditoria_acessos_operacao_check CHECK (
 operacao IN ('DESATIVAR','REATIVAR','REMOVER_VINCULO',
             'CRIAR_CONTA','ATRIBUIR_VINCULO','ALTERAR_PAPEL')
);
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint
   WHERE conrelid='public.auditoria_acessos'::regclass
     AND conname='auditoria_acessos_papeis_check') THEN
   ALTER TABLE auditoria_acessos ADD CONSTRAINT auditoria_acessos_papeis_check CHECK (
     (operacao <> 'ALTERAR_PAPEL' AND papel_anterior IS NULL AND papel_novo IS NULL)
     OR
     (operacao = 'ALTERAR_PAPEL'
       AND papel_anterior IN ('ADMIN_GERAL','COORDENADOR','PESSOA')
       AND papel_novo IN ('ADMIN_GERAL','COORDENADOR','PESSOA')
       AND papel_anterior <> papel_novo)
   );
 END IF;
END $$;
INSERT INTO versoes_banco(versao) VALUES ('013_alteracao_perfis') ON CONFLICT DO NOTHING;
COMMIT;
