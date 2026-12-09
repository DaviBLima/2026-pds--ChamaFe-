-- ETAPA 30. Pré-requisitos: backup/restore validado, migração 011 aplicada,
-- chave CHAMAFE_DADOS_SAUDE_CHAVE protegida e teste em cópia isolada.
-- Não há migração automática pelo instalador de código.
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM versoes_banco WHERE versao='011_perfil_saude_pessoa') THEN
   RAISE EXCEPTION 'Migração 011_perfil_saude_pessoa não aplicada';
 END IF;
 IF EXISTS(SELECT 1 FROM versoes_banco WHERE versao='012_acesso_cuidados_evento') THEN
   RAISE EXCEPTION 'Migração 012 já aplicada';
 END IF;
 IF to_regclass('public.pessoa_dados_sensiveis') IS NULL THEN
   RAISE EXCEPTION 'Tabela de saúde inexistente';
 END IF;
 IF to_regclass('public.auditoria_acessos_saude_evento') IS NOT NULL THEN
   RAISE EXCEPTION 'Tabela de auditoria 012 já existe; revisão manual necessária';
 END IF;
 IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='pessoa_dados_sensiveis' AND column_name='compartilhamento_eventos') THEN
   RAISE EXCEPTION 'Coluna compartilhamento_eventos já existe; revisão necessária';
 END IF;
END $$;
ALTER TABLE pessoa_dados_sensiveis
 ADD COLUMN compartilhamento_eventos boolean NOT NULL DEFAULT false,
 ADD COLUMN consentimento_compartilhamento_em timestamptz,
 ADD COLUMN versao_termo_compartilhamento varchar(60),
 ADD CONSTRAINT ck_compartilhamento_apoio CHECK (
   (compartilhamento_eventos=false AND consentimento_compartilhamento_em IS NULL AND versao_termo_compartilhamento IS NULL)
   OR (compartilhamento_eventos=true AND consentimento_compartilhamento_em IS NOT NULL AND versao_termo_compartilhamento IS NOT NULL)
 );
CREATE TABLE auditoria_acessos_saude_evento (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 usuario_id integer NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
 evento_id integer REFERENCES eventos(id) ON DELETE SET NULL,
 pessoa_id integer REFERENCES pessoas(id) ON DELETE SET NULL,
 acao varchar(12) NOT NULL CHECK(acao IN ('RESUMO','LISTAR','DETALHES')),
 finalidade varchar(40) NOT NULL CHECK(finalidade='APOIO_EVENTO'),
 realizado_em timestamptz NOT NULL DEFAULT now(),
);
CREATE INDEX ix_auditoria_acessos_saude_usuario ON auditoria_acessos_saude_evento(usuario_id, realizado_em DESC);
CREATE INDEX ix_auditoria_acessos_saude_pessoa ON auditoria_acessos_saude_evento(pessoa_id, realizado_em DESC);
CREATE INDEX ix_saude_consentimento_ativo ON pessoa_dados_sensiveis(pessoa_id) WHERE compartilhamento_eventos=true;
INSERT INTO versoes_banco(versao) VALUES ('012_acesso_cuidados_evento');
COMMIT;
