import { useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useChamaFe } from "../contexts/ChamaFeContext";
import "./ExperienciaEventos.css";

function dataHoje(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function formatarData(data: string): string {
  const partes = data.split("-");
  return partes.length === 3
    ? `${partes[2]}/${partes[1]}/${partes[0]}`
    : "—";
}

/**
 * Cadastro de participação efetiva de servos em eventos já realizados.
 * A aptidão dos últimos cinco anos deriva destas experiências confirmadas.
 */
export function RegistroExperiencias() {
  const {
    servos,
    eventos,
    experiencias,
    registrarExperiencia,
    excluirExperiencia,
  } = useChamaFe();

  const [servoId, setServoId] = useState("");
  const [eventoId, setEventoId] = useState("");
  const [funcao, setFuncao] = useState("");
  const [mensagem, setMensagem] = useState("");

  const eventosRealizados = useMemo(
    () => eventos
      .filter((e) => e.status === "Encerrado" && e.tipoEvento !== "Reciclagem" && e.dataFim <= dataHoje())
      .sort((a, b) => b.dataFim.localeCompare(a.dataFim)),
    [eventos]
  );

  const eventosPorId = new Map(eventos.map((e) => [e.id, e]));
  const servosPorId = new Map(servos.map((s) => [s.id, s]));
  const historico = [...experiencias].sort((a, b) => {
    const dataA = eventosPorId.get(a.eventoId)?.dataFim ?? "";
    const dataB = eventosPorId.get(b.eventoId)?.dataFim ?? "";
    return dataB.localeCompare(dataA) || b.id - a.id;
  });

  function salvar(eventoFormulario: FormEvent<HTMLFormElement>) {
    eventoFormulario.preventDefault();
    const resultado = registrarExperiencia({
      servoId: Number(servoId),
      eventoId: Number(eventoId),
      funcao: funcao.trim(),
    });
    setMensagem(resultado.mensagem);
    if (resultado.sucesso) {
      setServoId("");
      setEventoId("");
      setFuncao("");
    }
  }

  function excluir(id: number) {
    if (!window.confirm("Remover esta experiência confirmada do histórico?")) {
      return;
    }
    const resultado = excluirExperiencia(id);
    setMensagem(resultado.mensagem);
  }

  return (
    <section className="exp-painel" aria-label="Experiência dos servos">
      <div className="exp-cabecalho">
        <div>
          <span className="exp-sobretitulo">Experiência pastoral</span>
          <h2>Experiência em todos os tipos de evento</h2>
          <p>
            Registre em quais eventos o servo realmente trabalhou. Acampamentos,
            festas, retiros e outros tipos geram históricos diferentes.
          </p>
        </div>
        <div className="exp-contador">
          <strong>{experiencias.length}</strong>
          <span>participações confirmadas</span>
        </div>
      </div>

      <div className="exp-informacao">
        Só contam eventos com status <strong>Encerrado</strong> e data final
        já passada. Uma pessoa conta apenas uma vez por evento, mesmo
        que tenha atuado em várias equipes. Serviços confirmados nos últimos cinco anos geram aptidão automaticamente.
      </div>

      <form onSubmit={salvar} className="exp-formulario">
        <div className="exp-campo">
          <label htmlFor="exp-servo">Servo</label>
          <select id="exp-servo" required value={servoId}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => setServoId(e.target.value)}>
            <option value="">Selecione um servo</option>
            {servos.map((servo) => (
              <option key={servo.id} value={servo.id}>{servo.nome}</option>
            ))}
          </select>
        </div>
        <div className="exp-campo">
          <label htmlFor="exp-evento">Evento realizado</label>
          <select id="exp-evento" required value={eventoId}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => setEventoId(e.target.value)}>
            <option value="">Selecione um evento encerrado</option>
            {eventosRealizados.map((evento) => (
              <option key={evento.id} value={evento.id}>
                {evento.nome} — {evento.tipoEvento} ({formatarData(evento.dataFim)})
              </option>
            ))}
          </select>
        </div>
        <div className="exp-campo">
          <label htmlFor="exp-funcao">Equipe ou função exercida</label>
          <input id="exp-funcao" type="text" value={funcao}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setFuncao(e.target.value)}
            placeholder="Ex.: cozinha, acolhida, coordenação"
            maxLength={100} required />
        </div>
        <button type="submit" className="exp-primario"
          disabled={!servos.length || !eventosRealizados.length}>
          Confirmar experiência
        </button>
      </form>

      {mensagem && (
        <p className="exp-mensagem" role="status">{mensagem}</p>
      )}

      {!eventosRealizados.length && (
        <p className="exp-aviso">
          Ainda não existe evento encerrado. Finalize um evento real em Eventos
          para registrar as experiências correspondentes.
        </p>
      )}

      <div className="exp-tabela-rolagem">
        <table className="exp-tabela">
          <thead>
            <tr>
              <th>Servo</th>
              <th>Evento</th>
              <th>Categoria</th>
              <th>Função</th>
              <th>Concluído em</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            {historico.map((registro) => {
              const evento = eventosPorId.get(registro.eventoId);
              const servo = servosPorId.get(registro.servoId);
              return (
                <tr key={registro.id}>
                  <td>{servo?.nome ?? `Servo #${registro.servoId} não encontrado`}</td>
                  <td>{evento?.nome ?? `Evento #${registro.eventoId} não encontrado`}</td>
                  <td>{evento?.tipoEvento ?? "—"}</td>
                  <td>{registro.funcao}</td>
                  <td>{evento ? formatarData(evento.dataFim) : "—"}</td>
                  <td>
                    <button type="button" className="exp-perigo"
                      onClick={() => excluir(registro.id)}>Remover</button>
                  </td>
                </tr>
              );
            })}
            {historico.length === 0 && (
              <tr><td colSpan={6} className="exp-vazio">
                Nenhuma experiência confirmada. Os rankings começarão a aparecer
                quando os eventos históricos forem registrados.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Recomendações automáticas para o evento selecionado na escala. */
export function RecomendacoesEquipes() {
  const {
    eventos,
    obterRecomendacoesPorEvento,
  } = useChamaFe();
  const [idSelecionado, setIdSelecionado] = useState("");

  const disponiveis = eventos.filter((e) => e.status !== "Cancelado" && e.tipoEvento !== "Reciclagem");
  const evento = disponiveis.find((e) => String(e.id) === idSelecionado)
    ?? disponiveis.find((e) => e.status !== "Encerrado")
    ?? disponiveis[0];
  const ranking = evento ? obterRecomendacoesPorEvento(evento.id) : [];
  const recomendaveis = ranking.filter((p) => (p.apto || (p.estreanteAutorizado && p.mentorEscalado)) && !p.conflito && !p.jaEscalado);

  return (
    <section className="exp-painel exp-recomendacoes" aria-label="Recomendações por experiência">
      <div className="exp-cabecalho">
        <div>
          <span className="exp-sobretitulo">Apoio à escolha de equipes</span>
          <h2>Servos recomendados por categoria</h2>
          <p>
            O ranking muda conforme o tipo de evento. Prioriza experiência
            comprovada na mesma categoria, não a quantidade total de eventos.
          </p>
        </div>
      </div>
      <div className="exp-campo exp-seletor-evento">
        <label htmlFor="exp-alvo">Evento que está organizando</label>
        <select id="exp-alvo" value={evento ? String(evento.id) : ""}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => setIdSelecionado(e.target.value)}>
          {!evento && <option value="">Nenhum evento disponível</option>}
          {disponiveis.map((e) => (
            <option key={e.id} value={e.id}>{e.nome} — {e.tipoEvento}</option>
          ))}
        </select>
      </div>
      {evento && (
        <p className="exp-informacao">
          Categoria analisada: <strong>{evento.tipoEvento}</strong>. Participações
          confirmadas em eventos <strong>encerrados</strong> dessa categoria,
          em todo o histórico cadastrado. O evento atual não conta na pontuação.
        </p>
      )}
      <div className="exp-tabela-rolagem">
        <table className="exp-tabela">
          <thead><tr>
            <th>Posição</th><th>Servo</th><th>Experiências na categoria</th>
            <th>Última participação</th><th>Condição para escalar</th>
          </tr></thead>
          <tbody>
            {ranking.map((pessoa, indice) => (
              <tr key={pessoa.servoId}>
                <td><strong>#{indice + 1}</strong></td>
                <td>{pessoa.nome}</td>
                <td><strong>{pessoa.totalExperiencias}</strong></td>
                <td>{pessoa.ultimaParticipacao
                  ? formatarData(pessoa.ultimaParticipacao) : "—"}</td>
                <td>
                  {pessoa.jaEscalado ? "Já escalado neste evento"
                    : pessoa.conflito ? "Conflito de agenda"
                    : !pessoa.apto ? (pessoa.estreanteAutorizado ? (pessoa.mentorEscalado ? "Primeira escala supervisionada disponível" : "Primeira escala autorizada — escale o mentor") : "Primeira escala supervisionada necessária")
                    : "Disponível para avaliação"}
                </td>
              </tr>
            ))}
            {ranking.length === 0 && (
              <tr><td className="exp-vazio" colSpan={5}>
                Cadastre servos e eventos para gerar recomendações.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
      {evento && (
        <p className="exp-rodape">
          {recomendaveis.length} servo(s) sem impedimento identificado.
          A ordem é uma sugestão; a decisão continua com os administradores.
          É necessário confirmar disponibilidade, formação e adequação à função.
        </p>
      )}
    </section>
  );
}
