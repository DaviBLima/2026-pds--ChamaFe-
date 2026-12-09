import {
  ANOS_RETENCAO_RECICLAGEM,
  obterAnoAtual,
  obterAnoMinimoReciclagem,
  useChamaFe,
} from "../contexts/ChamaFeContext";
import FechamentoEvento from "../components/FechamentoEvento";
import { RegistroExperiencias } from "../components/ExperienciaEventos";
import PrimeiraEscala from "../components/PrimeiraEscala";
import "../components/ExperienciaEventos.css";
import "./Reciclagem.css";

/** Reciclagem é uma condição automática, não um evento cadastrado. */
export default function Reciclagem() {
  const {
    servos, eventos, registrosReciclagem, experiencias,
    servoPossuiReciclagemValida, obterUltimaReciclagemValida,
  } = useChamaFe();

  const aptos = servos.filter((s) => servoPossuiReciclagemValida(s.id)).length;
  const legados = registrosReciclagem.length;
  const eventosAntigos = eventos.filter((e) => e.tipoEvento === "Reciclagem").length;

  return (
    <main className="reciclagem-page">
      <header className="reciclagem-header">
        <div>
          <h1>Aptidão e experiência</h1>
          <p>
            A aptidão é calculada automaticamente com base nos eventos em que
            o servo efetivamente trabalhou. Não existe evento de reciclagem.
          </p>
        </div>
      </header>

      <section className="reciclagem-resumo">
        <div className="reciclagem-resumo-card"><span>Servos</span><strong>{servos.length}</strong></div>
        <div className="reciclagem-resumo-card"><span>Aptos</span><strong>{aptos}</strong></div>
        <div className="reciclagem-resumo-card"><span>Sem serviço recente confirmado</span><strong>{servos.length - aptos}</strong></div>
        <div className="reciclagem-resumo-card"><span>Experiências confirmadas</span><strong>{experiencias.length}</strong></div>
      </section>

      <section className="exp-painel">
        <div className="exp-cabecalho">
          <div>
            <h2>Reciclagem automática: {obterAnoMinimoReciclagem()} a {obterAnoAtual()}</h2>
            <p>
              Contam os últimos {ANOS_RETENCAO_RECICLAGEM} anos-calendário,
              inclusive o ano atual. Cada experiência deve estar confirmada
              em um evento encerrado, de qualquer categoria real.
            </p>
          </div>
        </div>
        <div className="exp-tabela-rolagem">
          <table className="exp-tabela">
            <thead><tr><th>Servo</th><th>Situação</th><th>Último serviço válido</th></tr></thead>
            <tbody>
              {servos.map((s) => {
                const ultimo = obterUltimaReciclagemValida(s.id);
                const evento = ultimo ? eventos.find((e) => e.id === ultimo.eventoId) : null;
                return <tr key={s.id}>
                  <td>{s.nome}</td>
                  <td>{ultimo ? "Apto" : "Primeira escala supervisionada ou retorno"}</td>
                  <td>{ultimo ? `${evento?.nome ?? "Evento"} (${ultimo.ano})` : "Nenhum serviço confirmado no período"}</td>
                </tr>;
              })}
              {!servos.length && (
                <tr><td colSpan={3} className="exp-vazio">Cadastre servos para começar.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {(legados > 0 || eventosAntigos > 0) && (
          <p className="exp-aviso">
            Existem {legados} registro(s) do modelo antigo de reciclagem e
            {eventosAntigos} evento(s) antigo(s) classificados como Reciclagem.
            Nada foi apagado. Eles não geram aptidão nova automaticamente;
            confira o trabalho real e registre a experiência correspondente abaixo.
          </p>
        )}
      </section>

      <PrimeiraEscala />
      <FechamentoEvento />
      <RegistroExperiencias />
    </main>
  );
}
