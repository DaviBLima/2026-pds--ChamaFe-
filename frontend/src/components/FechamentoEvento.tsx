import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useChamaFe } from "../contexts/ChamaFeContext";
import "./FechamentoEvento.css";

type Situacao = "Trabalhou" | "Faltou" | "Cancelou participação" | "Pendente";
type SituacaoArmazenada = "Faltou" | "Cancelou participação";

type Apontamento = {
  eventoId: number;
  servoId: number;
  situacao: SituacaoArmazenada;
  observacao: string;
  registradoEm: string;
};

const CHAVE = "chamafe_apontamentos_presenca_v1";

function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dataBR(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "—";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

function lerApontamentos(): Apontamento[] {
  try {
    const bruto: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    if (!Array.isArray(bruto)) return [];
    return bruto.filter((item): item is Apontamento => {
      if (!item || typeof item !== "object") return false;
      const x = item as Partial<Apontamento>;
      return Number.isInteger(x.eventoId) && Number.isInteger(x.servoId) &&
        (x.situacao === "Faltou" || x.situacao === "Cancelou participação") &&
        typeof x.observacao === "string" && typeof x.registradoEm === "string";
    });
  } catch {
    return [];
  }
}

/**
 * Fecha as escalas de um evento realizado.
 * Fonte de verdade de quem trabalhou: experiencias do Context.
 * Este componente só persiste faltas e cancelamentos, não cria aptidão por escala.
 */
export default function FechamentoEvento() {
  const { eventos, servos, escalas, experiencias, registrarExperiencia } = useChamaFe();
  const [eventoEscolhido, setEventoEscolhido] = useState("");
  const [servoEscolhido, setServoEscolhido] = useState("");
  const [situacaoDesejada, setSituacaoDesejada] = useState<Situacao>("Trabalhou");
  const [observacao, setObservacao] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [apontamentos, setApontamentos] = useState<Apontamento[]>(lerApontamentos);

  useEffect(() => {
    // Atualiza esta aba se outro navegador/aba fizer modificações.
    const atualizar = (event: StorageEvent) => {
      if (event.key === CHAVE || event.key === null) setApontamentos(lerApontamentos());
    };
    window.addEventListener("storage", atualizar);
    return () => window.removeEventListener("storage", atualizar);
  }, []);

  const fechados = useMemo(
    () => eventos.filter((e) =>
      e.status === "Encerrado" && e.tipoEvento !== "Reciclagem" &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.dataFim) && e.dataFim <= hojeISO()
    ).sort((a, b) => b.dataFim.localeCompare(a.dataFim)),
    [eventos]
  );
  const evento = fechados.find((e) => String(e.id) === eventoEscolhido) ?? fechados[0];
  const escalados = useMemo(() => {
    if (!evento) return [];
    // Se houver escala duplicada por erro de dados, mostra apenas um servo.
    const ids = new Set<number>();
    return escalas.filter((e) => {
      if (e.eventoId !== evento.id || ids.has(e.servoId)) return false;
      ids.add(e.servoId);
      return true;
    }).sort((a, b) => {
      const na = servos.find((s) => s.id === a.servoId)?.nome ?? "";
      const nb = servos.find((s) => s.id === b.servoId)?.nome ?? "";
      return na.localeCompare(nb, "pt-BR");
    });
  }, [escalas, servos, evento]);
  const escala = escalados.find((e) => String(e.servoId) === servoEscolhido) ?? escalados[0];
  const experienciaPorServo = new Set(
    experiencias.filter((x) => x.eventoId === evento?.id).map((x) => x.servoId)
  );
  const registroAtual = escala && evento
    ? apontamentos.find((p) => p.eventoId === evento.id && p.servoId === escala.servoId)
    : undefined;
  const situacaoAtual: Situacao = escala && experienciaPorServo.has(escala.servoId)
    ? "Trabalhou" : registroAtual?.situacao ?? "Pendente";
  const totalTrabalharam = escalados.filter((x) => experienciaPorServo.has(x.servoId)).length;
  const totalFaltaram = escalados.filter((x) => !experienciaPorServo.has(x.servoId) &&
    apontamentos.some((p) => p.eventoId === evento?.id && p.servoId === x.servoId && p.situacao === "Faltou")).length;
  const totalCancelaram = escalados.filter((x) => !experienciaPorServo.has(x.servoId) &&
    apontamentos.some((p) => p.eventoId === evento?.id && p.servoId === x.servoId && p.situacao === "Cancelou participação")).length;
  const pendentes = escalados.length - totalTrabalharam - totalFaltaram - totalCancelaram;
  const confirmadosSemEscala = experiencias.filter((x) =>
    x.eventoId === evento?.id && !escalados.some((e) => e.servoId === x.servoId)
  );
  const escalasDuplicadas = evento
    ? escalas.filter((a, i) => a.eventoId === evento.id &&
      escalas.findIndex((b) => b.eventoId === a.eventoId && b.servoId === a.servoId) !== i).length
    : 0;

  function atualizarApontamento(estado: SituacaoArmazenada | "Pendente", obs: string) {
    if (!evento || !escala) return;
    const semAnterior = lerApontamentos().filter((p) =>
      !(p.eventoId === evento.id && p.servoId === escala.servoId)
    );
    const proximos = estado === "Pendente" ? semAnterior : [...semAnterior, {
      eventoId: evento.id,
      servoId: escala.servoId,
      situacao: estado,
      observacao: obs,
      registradoEm: hojeISO(),
    }];
    // Grava primeiro; não exibe sucesso se o navegador recusar armazenamento.
    localStorage.setItem(CHAVE, JSON.stringify(proximos));
    setApontamentos(proximos);
  }

  function salvar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setMensagem("");
    if (!evento || !escala || !escalas.some((e) => e.id === escala.id && e.eventoId === evento.id)) {
      setMensagem("Selecione um evento encerrado e um servo efetivamente escalado.");
      return;
    }
    if (experienciaPorServo.has(escala.servoId)) {
      setMensagem("Este servo já possui trabalho confirmado. Para corrigir, revise primeiro a experiência na tabela de histórico abaixo.");
      return;
    }
    const nome = servos.find((s) => s.id === escala.servoId)?.nome ?? `Servo #${escala.servoId}`;
    if (situacaoDesejada === "Trabalhou") {
      if (!window.confirm(`Confirmar que ${nome} REALMENTE trabalhou em ${evento.nome}? Isso atualizará aptidão e recomendações.`)) return;
      const resultado = registrarExperiencia({ servoId: escala.servoId, eventoId: evento.id, funcao: escala.equipe.trim() });
      setMensagem(resultado.mensagem);
      if (resultado.sucesso) {
        try {
          atualizarApontamento("Pendente", "");
        } catch {
          setMensagem(`${resultado.mensagem} Aviso: não foi possível limpar o apontamento antigo no navegador.`);
        }
        setObservacao("");
      }
      return;
    }
    if (situacaoDesejada === "Pendente") {
      if (situacaoAtual === "Pendente") {
        setMensagem("Este registro já está pendente.");
        return;
      }
      if (!window.confirm(`Voltar a situação de ${nome} para Pendente?`)) return;
      try {
        atualizarApontamento("Pendente", "");
        setMensagem("Apontamento removido. A participação voltou a ficar pendente.");
        setObservacao("");
      } catch {
        setMensagem("Falha ao gravar no armazenamento. Nenhuma confirmação foi criada.");
      }
      return;
    }
    const obs = observacao.trim();
    if (obs.length < 5 || obs.length > 300) {
      setMensagem("Informe uma justificativa de 5 a 300 caracteres para falta ou cancelamento.");
      return;
    }
    if (!window.confirm(`Registrar para ${nome}: ${situacaoDesejada}? Isso NÃO contará como experiência.`)) return;
    try {
      atualizarApontamento(situacaoDesejada, obs);
      setMensagem(`Situação registrada: ${situacaoDesejada}. Nenhuma aptidão foi atribuída.`);
    } catch {
      setMensagem("Não foi possível gravar o apontamento. Verifique o armazenamento do navegador.");
    }
  }

  function escolherServo(id: number) {
    setServoEscolhido(String(id));
    const atual = apontamentos.find((p) => p.eventoId === evento?.id && p.servoId === id);
    setSituacaoDesejada("Trabalhou");
    setObservacao(atual?.observacao ?? "");
    setMensagem("");
  }

  function situacaoDe(id: number): Situacao {
    if (experienciaPorServo.has(id)) return "Trabalhou";
    return apontamentos.find((p) => p.eventoId === evento?.id && p.servoId === id)?.situacao ?? "Pendente";
  }

  return (
    <section className="fech-painel" aria-label="Fechamento de participação dos servos">
      <div className="fech-titulo">
        <div>
          <span className="fech-etiqueta">Conferência pós-evento</span>
          <h2>Confirmar quem realmente trabalhou</h2>
          <p>Estar escalado não gera experiência. Somente a confirmação de trabalho atualiza a aptidão automática e o ranking por categoria.</p>
        </div>
      </div>

      <div className="fech-campo fech-campo-evento">
        <label htmlFor="fech-evento">Evento encerrado</label>
        <select id="fech-evento" value={evento?.id ?? ""}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => { setEventoEscolhido(e.target.value); setServoEscolhido(""); setMensagem(""); setObservacao(""); setSituacaoDesejada("Trabalhou"); }}>
          {!evento && <option value="">Nenhum evento encerrado</option>}
          {fechados.map((e) => <option key={e.id} value={e.id}>{e.nome} — {e.tipoEvento} ({dataBR(e.dataFim)})</option>)}
        </select>
      </div>

      {evento && (
        <>
          <div className="fech-resumo">
            <div><strong>{escalados.length}</strong><span>Escalados</span></div>
            <div><strong>{totalTrabalharam}</strong><span>Trabalharam</span></div>
            <div><strong>{totalFaltaram}</strong><span>Faltaram</span></div>
            <div><strong>{totalCancelaram}</strong><span>Cancelaram</span></div>
            <div><strong>{pendentes}</strong><span>Pendentes</span></div>
          </div>
          {escalasDuplicadas > 0 && <p className="fech-aviso">Há {escalasDuplicadas} escala(s) duplicada(s) neste evento. Cada servo aparece apenas uma vez nesta conferência; revise a página Equipes.</p>}
          {confirmadosSemEscala.length > 0 && <p className="fech-aviso">
            Há {confirmadosSemEscala.length} experiência(s) confirmada(s) sem escala correspondente. Isso pode representar registros históricos importados ou inconsistências; revise na seção de histórico.
          </p>}
          {!escalados.length ? <p className="fech-aviso">Este evento não possui servos escalados. Cadastre as escalas na página Equipes ou registre a participação histórica comprovada na seção de experiências.</p> : (
            <>
              <div className="fech-tabela-rolagem">
                <table className="fech-tabela">
                  <thead><tr><th>Servo</th><th>Equipe</th><th>Situação atual</th><th>Ação</th></tr></thead>
                  <tbody>{escalados.map((e) => {
                    const atual = situacaoDe(e.servoId);
                    const nome = servos.find((s) => s.id === e.servoId)?.nome ?? `Servo #${e.servoId} não encontrado`;
                    return <tr key={e.servoId}>
                      <td>{nome}</td><td>{e.equipe}</td>
                      <td><span className={`fech-status fech-status-${atual === "Trabalhou" ? "feito" : atual === "Pendente" ? "pendente" : "ausente"}`}>{atual}</span></td>
                      <td><button type="button" onClick={() => escolherServo(e.servoId)}>{String(escala?.servoId) === String(e.servoId) ? "Selecionado" : "Conferir"}</button></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              <form className="fech-form" onSubmit={salvar}>
                <div className="fech-campo">
                  <label htmlFor="fech-servo">Servo a conferir</label>
                  <select id="fech-servo" value={escala?.servoId ?? ""} onChange={(e: ChangeEvent<HTMLSelectElement>) => escolherServo(Number(e.target.value))}>
                    {escalados.map((e) => <option key={e.servoId} value={e.servoId}>{servos.find((s) => s.id === e.servoId)?.nome ?? `Servo #${e.servoId}`}</option>)}
                  </select>
                </div>
                <div className="fech-campo">
                  <label htmlFor="fech-situacao">Resultado da conferência</label>
                  <select id="fech-situacao" value={situacaoDesejada} onChange={(e: ChangeEvent<HTMLSelectElement>) => { setSituacaoDesejada(e.target.value as Situacao); setMensagem(""); }} disabled={situacaoAtual === "Trabalhou"}>
                    <option value="Trabalhou">Trabalhou — confirmar experiência</option>
                    <option value="Faltou">Faltou — não gera experiência</option>
                    <option value="Cancelou participação">Cancelou participação — não gera experiência</option>
                    <option value="Pendente">Pendente — revisão futura</option>
                  </select>
                </div>
                {(situacaoDesejada === "Faltou" || situacaoDesejada === "Cancelou participação") && (
                  <div className="fech-campo fech-campo-largo">
                    <label htmlFor="fech-obs">Justificativa da ausência ou cancelamento</label>
                    <input id="fech-obs" value={observacao} onChange={(e: ChangeEvent<HTMLInputElement>) => setObservacao(e.target.value)} minLength={5} maxLength={300} required placeholder="Motivo registrado pela coordenação" />
                  </div>
                )}
                <div className="fech-acoes">
                  <button type="submit" disabled={situacaoAtual === "Trabalhou"}>Salvar resultado</button>
                  {situacaoAtual === "Trabalhou" && <span>Experiência já confirmada. Para corrigir, use a tabela de histórico abaixo.</span>}
                </div>
              </form>
            </>
          )}
        </>
      )}
      {!fechados.length && <p className="fech-aviso">Nenhum evento real está encerrado. Finalize um evento depois de realizado para conferir as presenças.</p>}
      {mensagem && <p className="fech-mensagem" role="status">{mensagem}</p>}
      <p className="fech-rodape">Faltas e cancelamentos são apontamentos administrativos locais. A confirmação de trabalho é registrada no histórico oficial de experiências do protótipo. Sem autenticação e backend, estes registros não possuem segurança de produção.</p>
    </section>
  );
}
