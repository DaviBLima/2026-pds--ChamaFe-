
import "./EquipesFiltroEquipe.css";
import { useState as useFiltroEquipesState } from "react";
import "./EquipesFiltroEvento.css";
import { RecomendacoesEquipes } from "../components/ExperienciaEventos";
import PainelIntegridade from "../components/PainelIntegridade";
import { useState } from "react";
import type { FormEvent } from "react";

import {
  useChamaFe,
  type Escala,
} from "../contexts/ChamaFeContext";

import "./Equipes.css";

function Equipes() {
  const {
    servos,
    eventos,
    escalas: escalasFonteFiltro,

    adicionarEscala,
    atualizarEscala,
    excluirEscala,

    servoPossuiReciclagemValida,
    obterUltimaReciclagemValida,
  } = useChamaFe();
  // Somente a listagem de escalas desta página é filtrada.
  // O contexto original continua com todos os eventos e escalas.
  const [filtroEventoEquipesId, setFiltroEventoEquipesId] = useFiltroEquipesState<string>("todos");
  const idsEventosFiltro = new Set(eventos.map((evento) => evento.id));
  const escalasSemEventoFiltro = escalasFonteFiltro.filter(
    (escala) => !idsEventosFiltro.has(escala.eventoId)
  );
  const escalasPorEvento = filtroEventoEquipesId === "todos"
    ? escalasFonteFiltro
    : filtroEventoEquipesId === "__sem_evento__"
      ? escalasSemEventoFiltro
      : escalasFonteFiltro.filter(
          (escala) => String(escala.eventoId) === filtroEventoEquipesId
        );

  // Filtro local: não modifica as escalas nem os eventos armazenados.
  const [filtroEquipeEquipesNome, setFiltroEquipeEquipesNome] = useFiltroEquipesState<string>("__todas_equipes__");
  const gruposEquipesEvento = [...new Set(
    escalasPorEvento.map((escala) => String(escala.equipe ?? "").trim() || "Sem equipe")
  )].sort((a, b) => {
    const totalA = escalasPorEvento.filter((escala) => (String(escala.equipe ?? "").trim() || "Sem equipe") === a).length;
    const totalB = escalasPorEvento.filter((escala) => (String(escala.equipe ?? "").trim() || "Sem equipe") === b).length;
    return totalB - totalA || a.localeCompare(b, "pt-BR");
  });
  const filtroEquipeEfetivo = gruposEquipesEvento.includes(filtroEquipeEquipesNome)
    ? filtroEquipeEquipesNome
    : "__todas_equipes__";
  const escalas = filtroEquipeEfetivo === "__todas_equipes__"
    ? escalasPorEvento
    : escalasPorEvento.filter((escala) => (String(escala.equipe ?? "").trim() || "Sem equipe") === filtroEquipeEfetivo);
  const eventosFiltroOrdenados = [...eventos].sort((a, b) =>
    String(b.dataInicio ?? "").localeCompare(String(a.dataInicio ?? "")) ||
    a.nome.localeCompare(b.nome, "pt-BR")
  );


  const [
    mostrarFormulario,
    setMostrarFormulario,
  ] = useState(false);

  const [
    escalaVisualizada,
    setEscalaVisualizada,
  ] = useState<
    Escala | null
  >(null);

  const [
    idEmEdicao,
    setIdEmEdicao,
  ] = useState<
    number | null
  >(null);

  const [
    servoId,
    setServoId,
  ] = useState("");

  const [
    eventoId,
    setEventoId,
  ] = useState("");

  const [
    equipe,
    setEquipe,
  ] = useState("");

  /* ========================================
     AUXILIARES
  ======================================== */

  function obterServo(
    id: number
  ) {
    return servos.find(
      (servo) =>
        servo.id === id
    );
  }

  function obterEvento(
    id: number
  ) {
    return eventos.find(
      (evento) =>
        evento.id === id
    );
  }

  function limparFormulario() {
    setIdEmEdicao(
      null
    );

    setServoId("");

    setEventoId("");

    setEquipe("");
  }

  function abrirNovaEscala() {
    limparFormulario();

    if (
      servos.length === 0
    ) {
      window.alert(
        "Cadastre pelo menos um servo."
      );

      return;
    }

    if (
      eventos.length ===
      0
    ) {
      window.alert(
        "Cadastre pelo menos um evento."
      );

      return;
    }

    setMostrarFormulario(
      true
    );
  }

  function fecharFormulario() {
    limparFormulario();

    setMostrarFormulario(
      false
    );
  }

  function editarEscala(
    escala: Escala
  ) {
    setIdEmEdicao(
      escala.id
    );

    setServoId(
      String(
        escala.servoId
      )
    );

    setEventoId(
      String(
        escala.eventoId
      )
    );

    setEquipe(
      escala.equipe
    );

    setMostrarFormulario(
      true
    );
  }

  /* ========================================
     SALVAR
  ======================================== */

  function salvarEscala(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!servoId) {
      window.alert(
        "Selecione um servo."
      );

      return;
    }

    if (!eventoId) {
      window.alert(
        "Selecione um evento."
      );

      return;
    }

    if (!equipe.trim()) {
      window.alert(
        "Informe a equipe."
      );

      return;
    }

    const dados = {
      servoId:
        Number(
          servoId
        ),

      eventoId:
        Number(
          eventoId
        ),

      equipe:
        equipe.trim(),
    };

    const resultado =
      idEmEdicao !== null
        ? atualizarEscala(
            idEmEdicao,
            dados
          )
        : adicionarEscala(
            dados
          );

    if (
      !resultado.sucesso
    ) {
      window.alert(
        resultado.mensagem
      );

      return;
    }

    fecharFormulario();
  }

  function removerEscala(
    id: number
  ) {
    const confirmar =
      window.confirm(
        "Deseja remover esta escala?"
      );

    if (!confirmar) {
      return;
    }

    excluirEscala(
      id
    );
  }

  /* ========================================
     INDICADORES
  ======================================== */

  const servosEscalados =
    new Set(
      escalas.map(
        (escala) =>
          escala.servoId
      )
    ).size;

  const pendencias =
    escalas.filter(
      (escala) =>
        !servoPossuiReciclagemValida(
          escala.servoId
        )
    ).length;

  return (
    <div className="equipes-page">
      <section className="equipes-filtro-evento" aria-label="Filtro de equipes por evento">
        <div className="equipes-filtro-evento__controle">
          <label htmlFor="equipes-evento-filtro">Filtrar equipes por evento</label>
          <select
            id="equipes-evento-filtro"
            value={filtroEventoEquipesId}
            onChange={(e: { target: { value: string } }) => { setFiltroEventoEquipesId(e.target.value); setFiltroEquipeEquipesNome("__todas_equipes__"); }}
          >
            <option value="todos">Todos os eventos ({escalasFonteFiltro.length} escalas)</option>
            {eventosFiltroOrdenados.map((evento) => (
              <option key={evento.id} value={String(evento.id)}>
                {evento.nome} — {evento.tipoEvento} ({escalasFonteFiltro.filter((escala) => escala.eventoId === evento.id).length} escalas)
              </option>
            ))}
            {escalasSemEventoFiltro.length > 0 && (
              <option value="__sem_evento__">Eventos não encontrados ({escalasSemEventoFiltro.length} escalas)</option>
            )}
          </select>
        </div>
        <div className="equipes-filtro-evento__controle equipes-filtro-equipe__controle">
          <label htmlFor="equipes-equipe-filtro">Filtrar por equipe</label>
          <select
            id="equipes-equipe-filtro"
            value={filtroEquipeEfetivo}
            onChange={(e: { target: { value: string } }) => setFiltroEquipeEquipesNome(e.target.value)}
          >
            <option value="__todas_equipes__">Todas as equipes ({escalasPorEvento.length} escalas)</option>
            {gruposEquipesEvento.map((nomeEquipe) => (
              <option key={nomeEquipe} value={nomeEquipe}>
                {nomeEquipe} ({escalasPorEvento.filter((escala) => (String(escala.equipe ?? "").trim() || "Sem equipe") === nomeEquipe).length} escalas)
              </option>
            ))}
          </select>
        </div>
        <div className="equipes-filtro-equipe__distribuicao" aria-label="Resumo de escalas por equipe">
          <strong>Distribuição por equipe</strong>
          {gruposEquipesEvento.length === 0 ? (
            <span>Nenhuma escala nesta seleção.</span>
          ) : (
            <div className="equipes-filtro-equipe__chips">
              {gruposEquipesEvento.map((nomeEquipe) => (
                <span key={nomeEquipe} className="equipes-filtro-equipe__chip">
                  {nomeEquipe}: {escalasPorEvento.filter((escala) => (String(escala.equipe ?? "").trim() || "Sem equipe") === nomeEquipe).length}
                </span>
              ))}
            </div>
          )}
        </div>
        <p className="equipes-filtro-evento__resumo" role="status" aria-live="polite">
          Exibindo {escalas.length} de {escalasFonteFiltro.length} escalas.
          {filtroEventoEquipesId !== "todos" && escalas.length === 0
            ? " Nenhum servo escalado para esta seleção."
            : ""}
        </p>
      
        
      </section>

      <RecomendacoesEquipes />

      <PainelIntegridade />

      <header className="equipes-header">

        <div>

          <h1>
            Equipes
          </h1>

          <p>
            Monte as equipes dos
            eventos e controle
            as escalas dos servos.
          </p>

        </div>

        <button
          type="button"
          className="nova-escala-button"
          onClick={
            abrirNovaEscala
          }
        >
          + Escalar servo
        </button>

      </header>

      {/* CHAMAFE_FLUXO_CLARO_25 — dados legados continuam separados e preservados. */}
      <p className="equipes-aviso-origem" role="note">
        <strong>Lista antiga de equipes.</strong> Esta página não mostra as mentorias do PostgreSQL. Para organizar a equipe atual, adicionar um mentor ou cancelar uma mentoria, escolha <strong>Organizar equipes e mentorias</strong> no menu lateral. O histórico desta página não foi apagado.
      </p>

      <section className="equipes-resumo">

        <div className="equipes-resumo-card">

          <span>
            Escalas
          </span>

          <strong>
            {escalas.length}
          </strong>

        </div>

        <div className="equipes-resumo-card">

          <span>
            Servos escalados
          </span>

          <strong>
            {servosEscalados}
          </strong>

        </div>

        <div className="equipes-resumo-card">

          <span>
            Eventos
          </span>

          <strong>
            {
              eventos.length
            }
          </strong>

        </div>

        <div className="equipes-resumo-card">

          <span>
            Pendências
          </span>

          <strong>
            {pendencias}
          </strong>

        </div>

      </section>

      {mostrarFormulario && (
        <div className="equipes-overlay">

          <div className="equipes-formulario">

            <header className="equipes-formulario-header">

              <div>

                <h2>
                  {idEmEdicao !==
                  null
                    ? "Editar escala"
                    : "Escalar servo"}
                </h2>

                <p>
                  O servo pode usar
                  qualquer reciclagem
                  válida dos últimos
                  5 anos.
                </p>

              </div>

              <button
                type="button"
                className="equipes-fechar"
                onClick={
                  fecharFormulario
                }
              >
                ×
              </button>

            </header>

            <form
              onSubmit={
                salvarEscala
              }
            >

              <div className="equipes-campo">

                <label htmlFor="servoEquipe">
                  Servo
                </label>

                <select
                  id="servoEquipe"
                  value={
                    servoId
                  }
                  onChange={(event) =>
                    setServoId(
                      event.target.value
                    )
                  }
                  required
                >

                  <option value="">
                    Selecione
                  </option>

                  {servos.map(
                    (servo) => {
                      const ultima =
                        obterUltimaReciclagemValida(
                          servo.id
                        );

                      return (
                        <option
                          key={
                            servo.id
                          }
                          value={
                            servo.id
                          }
                        >
                          {servo.nome}
                          {ultima
                            ? ` — reciclagem ${ultima.ano}`
                            : " — sem reciclagem válida"}
                        </option>
                      );
                    }
                  )}

                </select>

              </div>

              {servoId && (
                <div
                  style={{
                    marginBottom:
                      "20px",

                    padding:
                      "14px",

                    borderRadius:
                      "8px",

                    background:
                      servoPossuiReciclagemValida(
                        Number(
                          servoId
                        )
                      )
                        ? "#f0fdf4"
                        : "#fef2f2",

                    border:
                      servoPossuiReciclagemValida(
                        Number(
                          servoId
                        )
                      )
                        ? "1px solid #bbf7d0"
                        : "1px solid #fecaca",
                  }}
                >
                  {servoPossuiReciclagemValida(
                    Number(
                      servoId
                    )
                  )
                    ? `Apto para equipes. Última reciclagem válida: ${
                        obterUltimaReciclagemValida(
                          Number(
                            servoId
                          )
                        )?.ano
                      }.`
                    : "Este servo não possui reciclagem válida nos últimos 5 anos."}
                </div>
              )}

              <div className="equipes-campo">

                <label htmlFor="eventoEquipe">
                  Evento
                </label>

                <select
                  id="eventoEquipe"
                  value={
                    eventoId
                  }
                  onChange={(event) =>
                    setEventoId(
                      event.target.value
                    )
                  }
                  required
                >

                  <option value="">
                    Selecione
                  </option>

                  {eventos.map(
                    (evento) => (
                      <option
                        key={
                          evento.id
                        }
                        value={
                          evento.id
                        }
                      >
                        {
                          evento.nome
                        }
                      </option>
                    )
                  )}

                </select>

              </div>

              <div className="equipes-campo">

                <label htmlFor="nomeEquipe">
                  Equipe
                </label>

                <input
                  id="nomeEquipe"
                  type="text"
                  value={
                    equipe
                  }
                  onChange={(event) =>
                    setEquipe(
                      event.target.value
                    )
                  }
                  placeholder="Ex: Cozinha, Liturgia, Coordenador"
                  required
                />

              </div>

              <div className="equipes-formulario-botoes">

                <button
                  type="button"
                  className="equipes-cancelar"
                  onClick={
                    fecharFormulario
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="equipes-salvar"
                >
                  Salvar escala
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {escalaVisualizada && (
        <div
          className="equipes-overlay"
          onClick={() =>
            setEscalaVisualizada(
              null
            )
          }
        >

          <div
            className="equipes-visualizacao"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <header className="equipes-formulario-header">

              <div>

                <h2>
                  {obterServo(
                    escalaVisualizada.servoId
                  )?.nome ??
                    "Servo"}
                </h2>

                <p>
                  Detalhes da escala
                </p>

              </div>

              <button
                type="button"
                className="equipes-fechar"
                onClick={() =>
                  setEscalaVisualizada(
                    null
                  )
                }
              >
                ×
              </button>

            </header>

            <div>

              <p>
                <strong>
                  Evento:
                </strong>{" "}
                {obterEvento(
                  escalaVisualizada.eventoId
                )?.nome}
              </p>

              <p>
                <strong>
                  Equipe:
                </strong>{" "}
                {
                  escalaVisualizada.equipe
                }
              </p>

              <p>
                <strong>
                  Reciclagem:
                </strong>{" "}
                {servoPossuiReciclagemValida(
                  escalaVisualizada.servoId
                )
                  ? `Válida — última participação em ${
                      obterUltimaReciclagemValida(
                        escalaVisualizada.servoId
                      )?.ano
                    }`
                  : "Sem reciclagem válida"}
              </p>

            </div>

          </div>

        </div>
      )}

      <section className="equipes-card">

        <div className="equipes-card-header">

          <h2>
            Servos escalados
          </h2>

          <span>
            {escalas.length}{" "}
            registro(s)
          </span>

        </div>

        {escalas.length ===
        0 ? (

          <div className="equipes-empty">

            <h3>
              Nenhum servo escalado
            </h3>

            <p>
              Monte a primeira
              equipe do evento.
            </p>

          </div>

        ) : (

          <div className="equipes-table-container">

            <table className="equipes-table">

              <thead>

                <tr>
                  <th>Servo</th>
                  <th>Evento</th>
                  <th>Equipe</th>
                  <th>Reciclagem</th>
                  <th>Ações</th>
                </tr>

              </thead>

              <tbody>

                {escalas.map(
                  (escala) => {
                    const valida =
                      servoPossuiReciclagemValida(
                        escala.servoId
                      );

                    const ultima =
                      obterUltimaReciclagemValida(
                        escala.servoId
                      );

                    return (
                      <tr
                        key={
                          escala.id
                        }
                      >

                        <td>
                          {obterServo(
                            escala.servoId
                          )?.nome ??
                            "Servo não encontrado"}
                        </td>

                        <td>
                          {obterEvento(
                            escala.eventoId
                          )?.nome ??
                            "Evento não encontrado"}
                        </td>

                        <td>
                          {
                            escala.equipe
                          }
                        </td>

                        <td>

                          <span
                            className={
                              valida
                                ? "equipe-reciclagem equipe-reciclagem-ok"
                                : "equipe-reciclagem equipe-reciclagem-pendente"
                            }
                          >
                            {valida
                              ? `Válida (${ultima?.ano})`
                              : "Sem reciclagem válida"}
                          </span>

                        </td>

                        <td>

                          <div className="equipes-acoes">

                            <button
                              type="button"
                              className="equipes-ver"
                              onClick={() =>
                                setEscalaVisualizada(
                                  escala
                                )
                              }
                            >
                              Ver
                            </button>

                            <button
                              type="button"
                              className="equipes-editar"
                              onClick={() =>
                                editarEscala(
                                  escala
                                )
                              }
                            >
                              Editar
                            </button>

                            <button
                              type="button"
                              className="equipes-excluir"
                              onClick={() =>
                                removerEscala(
                                  escala.id
                                )
                              }
                            >
                              Remover
                            </button>

                          </div>

                        </td>

                      </tr>
                    );
                  }
                )}

              </tbody>

            </table>

          </div>

        )}

      </section>

    </div>
  );
}

export default Equipes;