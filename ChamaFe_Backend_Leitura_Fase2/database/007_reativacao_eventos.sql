-- ChamaFé — Integridade 05 / migração 007.
-- Impede que um evento cancelado com escalas seja reativado se algum servo
-- tiver sido escalado em outro evento com datas sobrepostas no intervalo.
-- A inclusão de escalas já é protegida pela migração 004; esta proteção
-- cobre a transição de status que não estava coberta.
-- Não cria/exclui eventos, pessoas, inscrições, escalas ou presenças.
-- Executar como um único script com psql -v ON_ERROR_STOP=1.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao = '004_equipes_escalas')
     OR NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao = '006_gestao_contas') THEN
    RAISE EXCEPTION 'Requer migrações 004_equipes_escalas e 006_gestao_contas';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'tg_validar_nova_escala'
      AND tgrelid = 'escalas'::regclass AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Trigger de integridade das escalas (004) não encontrado';
  END IF;
  IF EXISTS (SELECT 1 FROM versoes_banco WHERE versao = '007_reativacao_eventos') THEN
    RAISE EXCEPTION 'Migração 007 já aplicada; não execute novamente';
  END IF;
END $$;

CREATE FUNCTION fn_chamafe_proteger_reativacao_evento()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_servo_id integer;
BEGIN
  -- Revalidar apenas a transição de cancelado para ativo.
  IF OLD.status = 'Cancelado' AND NEW.status <> 'Cancelado' THEN
    -- Usa a MESMA chave advisory de 004. A ordem crescente evita deadlocks
    -- entre duas reativações concorrentes com vários servos.
    FOR v_servo_id IN
      SELECT DISTINCT es.servo_id
      FROM escalas es WHERE es.evento_id = NEW.id
      ORDER BY es.servo_id
    LOOP
      PERFORM pg_advisory_xact_lock(7144, v_servo_id);
    END LOOP;

    IF EXISTS (
      SELECT 1
      FROM escalas nossa
      JOIN escalas outra ON outra.servo_id = nossa.servo_id
      JOIN eventos e ON e.id = outra.evento_id
      WHERE nossa.evento_id = NEW.id
        AND outra.evento_id <> NEW.id
        AND e.status <> 'Cancelado'
        AND e.data_inicio <= NEW.data_fim
        AND e.data_fim >= NEW.data_inicio
    ) THEN
      RAISE EXCEPTION 'CHAMAFE_ESCALA_CONFLITO_REATIVACAO'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER tg_chamafe_proteger_reativacao_evento
BEFORE UPDATE OF status ON eventos
FOR EACH ROW
EXECUTE FUNCTION fn_chamafe_proteger_reativacao_evento();

INSERT INTO versoes_banco(versao)
VALUES ('007_reativacao_eventos');

COMMIT;
