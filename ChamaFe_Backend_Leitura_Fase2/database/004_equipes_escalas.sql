-- Fase 5: operações de equipes e escalas sem apagar histórico.
-- Pré-requisitos: migrações 001, 002, 003.
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao = '003_auditoria_cadastros') THEN
   RAISE EXCEPTION 'Aplique antes a migração 003_auditoria_cadastros (Fase 4)';
 END IF;
END $$;

-- Amplia a auditoria sem excluir entradas existentes.
ALTER TABLE auditoria_operacoes DROP CONSTRAINT IF EXISTS auditoria_operacoes_entidade_check;
ALTER TABLE auditoria_operacoes ADD CONSTRAINT auditoria_operacoes_entidade_check CHECK (
 entidade IN ('pessoas', 'eventos', 'servos', 'escalas', 'autorizacoes_iniciais', 'apontamentos_presenca')
);

-- O mesmo servo não pode integrar eventos simultâneos, mesmo em equipes diferentes.
-- Advisory lock serializa concorrência para o mesmo servo entre eventos distintos.
CREATE OR REPLACE FUNCTION fn_validar_nova_escala() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE e_status text; e_inicio date; e_fim date; v_apto boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(7144, NEW.servo_id);
 SELECT status, data_inicio, data_fim INTO e_status, e_inicio, e_fim
 FROM eventos WHERE id = NEW.evento_id;
 IF e_status IS NULL THEN RAISE EXCEPTION 'Evento inexistente'; END IF;
 IF e_status IN ('Encerrado','Cancelado','Em andamento') OR e_inicio <= CURRENT_DATE THEN
   RAISE EXCEPTION 'Escala só pode ser alterada antes do início de evento ativo';
 END IF;
 IF EXISTS (
   SELECT 1 FROM escalas x JOIN eventos e ON e.id = x.evento_id
   WHERE x.servo_id = NEW.servo_id AND x.id IS DISTINCT FROM NEW.id
     AND x.evento_id <> NEW.evento_id AND e.status <> 'Cancelado'
     AND e.data_inicio <= e_fim AND e.data_fim >= e_inicio
 ) THEN RAISE EXCEPTION 'Servo já escalado para outro evento em datas sobrepostas'; END IF;

 SELECT apto INTO v_apto FROM vw_aptidao_servos WHERE servo_id = NEW.servo_id;
 IF v_apto IS NULL THEN RAISE EXCEPTION 'Servo inexistente'; END IF;
 IF NOT v_apto AND NOT EXISTS (
   SELECT 1 FROM autorizacoes_iniciais ai
   JOIN escalas me ON me.servo_id = ai.mentor_servo_id AND me.evento_id = ai.evento_id
   JOIN vw_aptidao_servos av ON av.servo_id = ai.mentor_servo_id AND av.apto
   WHERE ai.servo_id = NEW.servo_id AND ai.evento_id = NEW.evento_id
 ) THEN
   RAISE EXCEPTION 'Servo não apto: exige autorização e mentor apto já escalado neste evento';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tg_validar_nova_escala ON escalas;
CREATE TRIGGER tg_validar_nova_escala BEFORE INSERT OR UPDATE OF servo_id, evento_id ON escalas
FOR EACH ROW EXECUTE FUNCTION fn_validar_nova_escala();

-- Alterar o período de um evento com escalas invalidaria verificações já feitas.
CREATE OR REPLACE FUNCTION fn_bloquear_datas_evento_escalado() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (OLD.data_inicio, OLD.data_fim) IS DISTINCT FROM (NEW.data_inicio, NEW.data_fim)
    AND EXISTS (SELECT 1 FROM escalas WHERE evento_id = OLD.id) THEN
  RAISE EXCEPTION 'Remova as escalas antes de alterar as datas do evento';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tg_bloquear_datas_evento_escalado ON eventos;
CREATE TRIGGER tg_bloquear_datas_evento_escalado BEFORE UPDATE OF data_inicio, data_fim ON eventos
FOR EACH ROW EXECUTE FUNCTION fn_bloquear_datas_evento_escalado();

-- Protege o mentor: ele não pode sair da escala deixando um aprendiz escalado.
CREATE OR REPLACE FUNCTION fn_proteger_mentor_escalado() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (
  SELECT 1 FROM autorizacoes_iniciais ai
  JOIN escalas aprendiz ON aprendiz.servo_id=ai.servo_id AND aprendiz.evento_id=ai.evento_id
  WHERE ai.mentor_servo_id=OLD.servo_id AND ai.evento_id=OLD.evento_id
 ) THEN RAISE EXCEPTION 'Mentor possui aprendiz escalado: remova primeiro a escala do aprendiz'; END IF;
 RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS tg_proteger_mentor_escalado ON escalas;
CREATE TRIGGER tg_proteger_mentor_escalado BEFORE DELETE ON escalas
FOR EACH ROW EXECUTE FUNCTION fn_proteger_mentor_escalado();

CREATE OR REPLACE FUNCTION fn_proteger_autorizacao() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM escalas WHERE servo_id=OLD.servo_id AND evento_id=OLD.evento_id) THEN
  RAISE EXCEPTION 'Remova a escala do aprendiz antes de excluir sua autorização';
 END IF;
 RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS tg_proteger_autorizacao ON autorizacoes_iniciais;
CREATE TRIGGER tg_proteger_autorizacao BEFORE DELETE ON autorizacoes_iniciais
FOR EACH ROW EXECUTE FUNCTION fn_proteger_autorizacao();

CREATE INDEX IF NOT EXISTS ix_autorizacoes_mentor_evento ON autorizacoes_iniciais(mentor_servo_id, evento_id);
INSERT INTO versoes_banco(versao) VALUES ('004_equipes_escalas') ON CONFLICT DO NOTHING;
COMMIT;
