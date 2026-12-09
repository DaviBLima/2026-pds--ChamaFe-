import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useChamaFe } from "../contexts/ChamaFeContext";

/** Autorização excepcional de uma escala por evento, com mentor. */
export default function PrimeiraEscala() {
  const {
    servos, eventos, escalas, experiencias, autorizacoesIniciais,
    servoPossuiReciclagemValida, autorizarPrimeiraEscala,
    revogarPrimeiraEscala,
  } = useChamaFe();
  const [servoId, setServoId] = useState("");
  const [eventoId, setEventoId] = useState("");
  const [mentorServoId, setMentorServoId] = useState("");
  const [justificativa, setJustificativa] = useState("");
  const [mensagem, setMensagem] = useState("");

  const eventosDisponiveis = eventos.filter(
    (e) => e.status !== "Encerrado" && e.status !== "Cancelado" && e.tipoEvento !== "Reciclagem"
  );
  const novatos = servos.filter((s) => !servoPossuiReciclagemValida(s.id));
  const mentores = servos.filter((s) => servoPossuiReciclagemValida(s.id));
  const evento = eventos.find((e) => e.id === Number(eventoId));
  const mentorEstaEscalado = escalas.some(
    (e) => e.servoId === Number(mentorServoId) && e.eventoId === Number(eventoId)
  );

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const resultado = autorizarPrimeiraEscala({
      servoId: Number(servoId),
      eventoId: Number(eventoId),
      mentorServoId: Number(mentorServoId),
      justificativa,
    });
    setMensagem(resultado.mensagem);
    if (resultado.sucesso) {
      setServoId(""); setEventoId(""); setMentorServoId(""); setJustificativa("");
    }
  }

  function nomeServo(id: number): string {
    return servos.find((s) => s.id === id)?.nome ?? `Servo #${id} não encontrado`;
  }

  return (
    <section className="exp-painel" aria-label="Primeira escala supervisionada">
      <div className="exp-cabecalho">
        <div>
          <span className="exp-sobretitulo">Entrada de novos servos</span>
          <h2>Primeira escala supervisionada</h2>
          <p>
            Um servo sem experiência recente pode começar acompanhado por um mentor apto.
            A autorização é específica para um evento e não gera aptidão automática.
          </p>
        </div>
      </div>
      <p className="exp-informacao">
        Primeiro escale o mentor no evento pela tela Equipes. Depois autorize o
        novo servo aqui e faça sua escala normalmente. Após o encerramento,
        confirme o serviço realizado na seção de histórico abaixo.
      </p>

      <form onSubmit={enviar} className="exp-formulario">
        <div className="exp-campo">
          <label htmlFor="pe-servo">Novo servo ou servo sem experiência recente</label>
          <select id="pe-servo" required value={servoId} onChange={(e: ChangeEvent<HTMLSelectElement>) => setServoId(e.target.value)}>
            <option value="">Selecione</option>
            {novatos.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
        </div>
        <div className="exp-campo">
          <label htmlFor="pe-evento">Evento da primeira escala</label>
          <select id="pe-evento" required value={eventoId} onChange={(e: ChangeEvent<HTMLSelectElement>) => setEventoId(e.target.value)}>
            <option value="">Selecione</option>
            {eventosDisponiveis.map((e) =>
              <option key={e.id} value={e.id}>{e.nome} — {e.tipoEvento}</option>
            )}
          </select>
        </div>
        <div className="exp-campo">
          <label htmlFor="pe-mentor">Mentor experiente</label>
          <select id="pe-mentor" required value={mentorServoId} onChange={(e: ChangeEvent<HTMLSelectElement>) => setMentorServoId(e.target.value)}>
            <option value="">Selecione</option>
            {mentores.filter((s) => s.id !== Number(servoId)).map((s) =>
              <option key={s.id} value={s.id}>{s.nome}</option>
            )}
          </select>
        </div>
        <div className="exp-campo">
          <label htmlFor="pe-justificativa">Motivo e condições da supervisão</label>
          <input id="pe-justificativa" value={justificativa}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setJustificativa(e.target.value)} maxLength={300}
            placeholder="Ex.: primeira atuação na acolhida, com acompanhamento"
            required />
        </div>
        <button className="exp-primario" type="submit"
          disabled={!novatos.length || !mentores.length || !eventosDisponiveis.length}>
          Autorizar primeira escala
        </button>
      </form>
      {evento && mentorServoId && !mentorEstaEscalado && (
        <p className="exp-aviso">
          Atenção: o mentor ainda não está escalado em {evento.nome}. A autorização
          pode ser cadastrada, mas a escala do novato somente será aceita
          depois que o mentor estiver escalado nesse mesmo evento.
        </p>
      )}
      {!mentores.length && (
        <p className="exp-aviso">
          Nenhum mentor está apto. Registre primeiro experiências reais e
          verificadas de servos que já trabalharam em eventos anteriores.
        </p>
      )}
      {mensagem && <p className="exp-mensagem" role="status">{mensagem}</p>}

      <div className="exp-tabela-rolagem">
        <table className="exp-tabela">
          <thead><tr>
            <th>Servo iniciado</th><th>Evento</th><th>Mentor</th><th>Autorizado em</th><th>Ação</th>
          </tr></thead>
          <tbody>
            {autorizacoesIniciais.map((a) => (
              <tr key={a.id}>
                <td>{nomeServo(a.servoId)}</td>
                <td>{eventos.find((e) => e.id === a.eventoId)?.nome ?? `Evento #${a.eventoId}`}</td>
                <td>{nomeServo(a.mentorServoId)}</td>
                <td>{a.autorizadoEm.split("-").reverse().join("/")}</td>
                <td>
                  {experiencias.some((x) => x.servoId === a.servoId && x.eventoId === a.eventoId)
                    ? "Experiência confirmada"
                    : <button type="button" className="exp-perigo" onClick={() => {
                        if (!window.confirm("Revogar esta autorização?")) return;
                        setMensagem(revogarPrimeiraEscala(a.id).mensagem);
                      }}>Revogar</button>}
                </td>
              </tr>
            ))}
            {!autorizacoesIniciais.length && (
              <tr><td colSpan={5} className="exp-vazio">Nenhuma autorização de entrada registrada.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
