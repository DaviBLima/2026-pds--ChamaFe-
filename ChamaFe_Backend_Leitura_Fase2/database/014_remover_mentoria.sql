-- ChamaFe 014 - Desativacao permanente do fluxo de mentoria/supervisao inicial.
-- Mantem tabelas de historico e dados existentes. Nao apagar as autorizacoes legadas.
-- APLICAR NO BANCO DE HOMOLOGACAO PRIMEIRO. Validar em copia antes de producao.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$ BEGIN
  IF current_database() <> 'chamafe' THEN
    RAISE EXCEPTION 'Banco inesperado: %. Esperado chamafe. Operacao cancelada.', current_database();
  END IF;
  IF to_regclass('public.versoes_banco') IS NULL OR
     to_regclass('public.escalas') IS NULL OR
     to_regclass('public.eventos') IS NULL OR
     to_regprocedure('public.fn_validar_nova_escala()') IS NULL THEN
    RAISE EXCEPTION 'Banco ChamaFe sem as estruturas esperadas. Operacao cancelada.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.versoes_banco WHERE versao = '014_remover_mentoria') THEN
    RAISE EXCEPTION 'Migração 014 já aplicada. Não execute novamente.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.versoes_banco WHERE versao = '008_consistencia_datas') THEN
    RAISE EXCEPTION 'A migracao 008_consistencia_datas deve existir antes da 014.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'tg_validar_nova_escala'
      AND tgrelid = 'public.escalas'::regclass AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'Trigger de validacao da escala ausente. Operacao cancelada.';
  END IF;
  IF position('autorizacoes_iniciais' in pg_get_functiondef(to_regprocedure('public.fn_validar_nova_escala()'))) = 0 THEN
    RAISE EXCEPTION 'Funcao de escala difere da versao prevista. Revisao manual necessaria.';
  END IF;
END $$;

-- Preserva validacoes de datas, status, sobreposicao e advisory lock.
-- Remove somente a exigencia de autorizacao e mentor para servo iniciante.
CREATE OR REPLACE FUNCTION public.fn_validar_nova_escala()
RETURNS trigger LANGUAGE plpgsql AS $chamafe$
DECLARE
  e_status text;
  e_inicio date;
  e_fim date;
BEGIN
  PERFORM pg_advisory_xact_lock(7144, NEW.servo_id);
  SELECT status, data_inicio, data_fim INTO e_status, e_inicio, e_fim
  FROM public.eventos WHERE id=NEW.evento_id;
  IF e_status IS NULL THEN
    RAISE EXCEPTION 'Evento inexistente';
  END IF;
  IF e_status IN ('Encerrado','Cancelado','Em andamento')
     OR e_inicio <= (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'Escala so pode ser alterada antes do inicio de evento ativo';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.escalas x
    JOIN public.eventos e ON e.id = x.evento_id
    WHERE x.servo_id = NEW.servo_id
      AND x.id IS DISTINCT FROM NEW.id
      AND x.evento_id <> NEW.evento_id
      AND e.status <> 'Cancelado'
      AND e.data_inicio <= e_fim AND e.data_fim >= e_inicio
  ) THEN
    RAISE EXCEPTION 'Servo ja escalado para outro evento em datas sobrepostas';
  END IF;
  RETURN NEW;
END;
$chamafe$;

-- Desliga protecoes exclusivas de mentor/aprendiz, sem tocar no historico.
DROP TRIGGER IF EXISTS tg_proteger_mentor_escalado ON public.escalas;
DO $$ BEGIN
  IF to_regclass('public.autorizacoes_iniciais') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS tg_proteger_autorizacao ON public.autorizacoes_iniciais';
  END IF;
END $$;
DROP FUNCTION IF EXISTS public.fn_proteger_mentor_escalado();
DROP FUNCTION IF EXISTS public.fn_proteger_autorizacao();

INSERT INTO public.versoes_banco(versao) VALUES ('014_remover_mentoria')
ON CONFLICT (versao) DO NOTHING;
COMMIT;
