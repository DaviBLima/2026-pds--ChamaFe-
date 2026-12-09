-- ChamaFe 06: uniformizar o calendario de escalas em America/Sao_Paulo.
-- Nao altera registros de negocio. Modifica apenas a definicao de uma funcao
-- existente preservando suas demais validacoes e o trigger atual.
BEGIN;
DO $migracao$
DECLARE
  definicao text;
  antigo constant text := 'e_inicio <= CURRENT_DATE';
  novo constant text := 'e_inicio <= (now() AT TIME ZONE ''America/Sao_Paulo'')::date';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao='004_equipes_escalas')
     OR NOT EXISTS (SELECT 1 FROM versoes_banco WHERE versao='007_reativacao_eventos') THEN
    RAISE EXCEPTION 'Aplique antes as migracoes 004 e 007';
  END IF;
  IF EXISTS (SELECT 1 FROM versoes_banco WHERE versao='008_consistencia_datas') THEN
    RAISE EXCEPTION 'Migracao 008 ja aplicada';
  END IF;
  SELECT pg_get_functiondef(to_regprocedure('public.fn_validar_nova_escala()')) INTO definicao;
  IF definicao IS NULL THEN
    RAISE EXCEPTION 'Funcao fn_validar_nova_escala nao encontrada';
  END IF;
  IF (length(definicao)-length(replace(definicao,antigo,''))) <> length(antigo) THEN
    RAISE EXCEPTION 'Definicao da funcao de escalas difere da versao esperada. Nenhuma alteracao aplicada.';
  END IF;
  -- Troca somente a comparacao de calendario, sem substituir as demais regras.
  EXECUTE replace(definicao, antigo, novo);
END
$migracao$;
INSERT INTO versoes_banco(versao) VALUES ('008_consistencia_datas');
COMMIT;
