import { useChamaFe } from "../contexts/ChamaFeContext";

import "./Dashboard.css";

function Dashboard() {
  const {
    eventos,
    campistas,
    servos,
    registrosReciclagem,
    escalas,
  } = useChamaFe();

  /* ========================================
     CONTADORES
  ======================================== */

  const totalCampistas =
    campistas.length;

  const campistasAprovados =
    campistas.filter(
      (campista) =>
        campista.statusInscricao ===
        "Aprovado"
    ).length;

  const listaEspera =
    campistas.filter(
      (campista) =>
        campista.statusInscricao ===
        "Lista de espera"
    ).length;

  const totalServos =
    servos.length;

  const servosEscalados =
    new Set(
      escalas.map(
        (escala) =>
          escala.servoId
      )
    ).size;

  const eventosAtivos =
    eventos.filter(
      (evento) =>
        evento.status !==
        "Encerrado"
    ).length;

  /* ========================================
     VERIFICAR RECICLAGEM DA ESCALA
  ======================================== */

  function escalaPossuiReciclagem(
    servoId: number,
    eventoId: number
  ) {
    const evento =
      eventos.find(
        (item) =>
          item.id ===
          eventoId
      );

    if (
      !evento ||
      !evento.dataInicio
    ) {
      return false;
    }

    const ano =
      Number(
        evento.dataInicio.split(
          "-"
        )[0]
      );

    return registrosReciclagem.some(
      (registro) =>
        registro.servoId ===
          servoId &&
        registro.ano ===
          ano &&
        registro.participou
    );
  }

  /* ========================================
     PENDÊNCIAS
  ======================================== */

  const escalasPendentes =
    escalas.filter(
      (escala) =>
        !escalaPossuiReciclagem(
          escala.servoId,
          escala.eventoId
        )
    );

  const totalPendencias =
    escalasPendentes.length;

  /* ========================================
     FORMATAÇÃO DE DATA
  ======================================== */

  function formatarData(
    data: string
  ) {
    if (!data) {
      return "-";
    }

    const [
      ano,
      mes,
      dia,
    ] = data.split("-");

    return `${dia}/${mes}/${ano}`;
  }

  /* ========================================
     PRÓXIMOS EVENTOS
  ======================================== */

  const hoje =
    new Date();

  hoje.setHours(
    0,
    0,
    0,
    0
  );

  const proximosEventos =
    [...eventos]
      .filter(
        (evento) => {
          if (
            !evento.dataInicio
          ) {
            return false;
          }

          const dataEvento =
            new Date(
              `${evento.dataInicio}T00:00:00`
            );

          return (
            dataEvento >= hoje &&
            evento.status !==
              "Encerrado"
          );
        }
      )
      .sort(
        (a, b) =>
          a.dataInicio.localeCompare(
            b.dataInicio
          )
      )
      .slice(0, 5);

  /* ========================================
     BUSCAR SERVO
  ======================================== */

  function obterNomeServo(
    servoId: number
  ) {
    const servo =
      servos.find(
        (item) =>
          item.id ===
          servoId
      );

    return servo
      ? servo.nome
      : "Servo não encontrado";
  }

  /* ========================================
     BUSCAR EVENTO
  ======================================== */

  function obterNomeEvento(
    eventoId: number
  ) {
    const evento =
      eventos.find(
        (item) =>
          item.id ===
          eventoId
      );

    return evento
      ? evento.nome
      : "Evento não encontrado";
  }

  return (
    <div className="dashboard-page">

      {/* =====================================
          CABEÇALHO
      ====================================== */}

      <header className="dashboard-header">

        <div>
          <span className="dashboard-subtitle">
            Visão geral
          </span>

          <h1>
            Dashboard
          </h1>

          <p>
            Acompanhe os principais
            dados do ChamaFé.
          </p>
        </div>

        <div className="dashboard-user">
          Administrador
        </div>

      </header>

      {/* =====================================
          INDICADORES PRINCIPAIS
      ====================================== */}

      <section className="dashboard-cards">

        <div className="dashboard-card">

          <span className="dashboard-card-title">
            Campistas inscritos
          </span>

          <strong>
            {totalCampistas}
          </strong>

          <small>
            Total de inscrições
          </small>

        </div>

        <div className="dashboard-card">

          <span className="dashboard-card-title">
            Campistas aprovados
          </span>

          <strong>
            {campistasAprovados}
          </strong>

          <small>
            {listaEspera} na lista
            de espera
          </small>

        </div>

        <div className="dashboard-card">

          <span className="dashboard-card-title">
            Servos escalados
          </span>

          <strong>
            {servosEscalados}
          </strong>

          <small>
            {totalServos} servos
            cadastrados
          </small>

        </div>

        <div
          className={`dashboard-card ${
            totalPendencias > 0
              ? "dashboard-card-alerta"
              : ""
          }`}
        >

          <span className="dashboard-card-title">
            Pendências
          </span>

          <strong>
            {totalPendencias}
          </strong>

          <small>
            Escalas com problema
            de reciclagem
          </small>

        </div>

      </section>

      {/* =====================================
          SEGUNDA LINHA DE INDICADORES
      ====================================== */}

      <section className="dashboard-mini-cards">

        <div className="dashboard-mini-card">

          <span>
            Eventos ativos
          </span>

          <strong>
            {eventosAtivos}
          </strong>

        </div>

        <div className="dashboard-mini-card">

          <span>
            Servos cadastrados
          </span>

          <strong>
            {totalServos}
          </strong>

        </div>

        <div className="dashboard-mini-card">

          <span>
            Escalas realizadas
          </span>

          <strong>
            {escalas.length}
          </strong>

        </div>

        <div className="dashboard-mini-card">

          <span>
            Registros de reciclagem
          </span>

          <strong>
            {
              registrosReciclagem.length
            }
          </strong>

        </div>

      </section>

      {/* =====================================
          CONTEÚDO
      ====================================== */}

      <section className="dashboard-grid">

        {/* PRÓXIMOS EVENTOS */}

        <div className="dashboard-panel">

          <div className="dashboard-panel-header">

            <div>
              <h2>
                Próximos eventos
              </h2>

              <p>
                Eventos futuros
                cadastrados.
              </p>
            </div>

          </div>

          {proximosEventos.length ===
          0 ? (

            <div className="dashboard-empty">

              <h3>
                Nenhum próximo evento
              </h3>

              <p>
                Os próximos
                eventos aparecerão
                aqui.
              </p>

            </div>

          ) : (

            <div className="dashboard-eventos">

              {proximosEventos.map(
                (evento) => {

                  const inscritos =
                    campistas.filter(
                      (campista) =>
                        campista.eventoId ===
                        evento.id
                    ).length;

                  const aprovados =
                    campistas.filter(
                      (campista) =>
                        campista.eventoId ===
                          evento.id &&
                        campista.statusInscricao ===
                          "Aprovado"
                    ).length;

                  return (
                    <div
                      className="dashboard-evento"
                      key={
                        evento.id
                      }
                    >

                      <div className="dashboard-evento-info">

                        <strong>
                          {
                            evento.nome
                          }
                        </strong>

                        <span>
                          {formatarData(
                            evento.dataInicio
                          )}
                          {" até "}
                          {formatarData(
                            evento.dataFim
                          )}
                        </span>

                      </div>

                      <div className="dashboard-evento-numeros">

                        <span>
                          {inscritos} inscritos
                        </span>

                        <strong>
                          {aprovados}/
                          {
                            evento.limiteParticipantes
                          }
                        </strong>

                      </div>

                    </div>
                  );
                }
              )}

            </div>

          )}

        </div>

        {/* PENDÊNCIAS */}

        <div className="dashboard-panel">

          <div className="dashboard-panel-header">

            <div>
              <h2>
                Pendências
              </h2>

              <p>
                Itens que precisam
                de atenção.
              </p>
            </div>

          </div>

          {escalasPendentes.length ===
          0 ? (

            <div className="dashboard-empty">

              <h3>
                Nenhuma pendência
              </h3>

              <p>
                As escalas estão
                regulares.
              </p>

            </div>

          ) : (

            <div className="dashboard-pendencias">

              {escalasPendentes
                .slice(0, 5)
                .map(
                  (escala) => (

                    <div
                      className="dashboard-pendencia"
                      key={
                        escala.id
                      }
                    >

                      <div>

                        <strong>
                          {obterNomeServo(
                            escala.servoId
                          )}
                        </strong>

                        <span>
                          {obterNomeEvento(
                            escala.eventoId
                          )}
                        </span>

                      </div>

                      <span className="dashboard-pendencia-badge">
                        Reciclagem
                      </span>

                    </div>

                  )
                )}

            </div>

          )}

        </div>

      </section>

    </div>
  );
}

export default Dashboard;