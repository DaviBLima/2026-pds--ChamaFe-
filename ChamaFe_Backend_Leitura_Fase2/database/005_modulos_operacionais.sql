-- ChamaFé Fase 6. Não apaga dados; valida a existência das fases anteriores.
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM versoes_banco WHERE versao='004_equipes_escalas') THEN
  RAISE EXCEPTION 'A Fase 5 (004_equipes_escalas) deve estar aplicada antes da Fase 6';
 END IF;
 IF EXISTS(SELECT 1 FROM vw_estoque_materiais WHERE saldo < 0) THEN
  RAISE EXCEPTION 'Existe saldo de material negativo: corrija antes de ativar os bloqueios';
 END IF;
END $$;

ALTER TABLE auditoria_operacoes DROP CONSTRAINT IF EXISTS auditoria_operacoes_entidade_check;
ALTER TABLE auditoria_operacoes ADD CONSTRAINT auditoria_operacoes_entidade_check CHECK (
 entidade IN ('pessoas','eventos','servos','escalas','autorizacoes_iniciais','apontamentos_presenca',
             'campistas','celulas','membros_celula','materiais','movimentacoes_material')
);

-- Serializa as entradas/saídas do mesmo material, inclusive com clientes SQL externos.
CREATE OR REPLACE FUNCTION fn_chamafe_controlar_estoque() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_saldo numeric(12,2);
BEGIN
 IF TG_OP <> 'INSERT' THEN
   RAISE EXCEPTION 'Movimentações são imutáveis; para corrigir, lance uma movimentação compensatória';
 END IF;
 PERFORM 1 FROM materiais WHERE id=NEW.material_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Material não encontrado'; END IF;
 IF NEW.tipo = 'Saída' THEN
   SELECT saldo INTO v_saldo FROM vw_estoque_materiais WHERE material_id=NEW.material_id;
   IF COALESCE(v_saldo,0) < NEW.quantidade THEN
     RAISE EXCEPTION 'Estoque insuficiente para saída. Saldo atual: %', COALESCE(v_saldo,0);
   END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tg_chamafe_controlar_estoque ON movimentacoes_material;
CREATE TRIGGER tg_chamafe_controlar_estoque
BEFORE INSERT OR UPDATE OR DELETE ON movimentacoes_material
FOR EACH ROW EXECUTE FUNCTION fn_chamafe_controlar_estoque();

-- Não reduzir limite de vagas abaixo do número de campistas aprovados.
CREATE OR REPLACE FUNCTION fn_chamafe_proteger_vagas() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.limite_participantes > 0 AND
   (SELECT count(*) FROM campistas WHERE evento_id=NEW.id AND status_inscricao='Aprovado') > NEW.limite_participantes THEN
  RAISE EXCEPTION 'O limite é inferior ao número atual de campistas aprovados';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tg_chamafe_proteger_vagas ON eventos;
CREATE TRIGGER tg_chamafe_proteger_vagas
BEFORE UPDATE OF limite_participantes ON eventos
FOR EACH ROW EXECUTE FUNCTION fn_chamafe_proteger_vagas();

INSERT INTO versoes_banco(versao) VALUES ('005_modulos_operacionais') ON CONFLICT DO NOTHING;
COMMIT;
