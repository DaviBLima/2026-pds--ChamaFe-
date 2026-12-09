import { useChamaFe } from "../contexts/ChamaFeContext";

import "./CensoCelulas.css";

type ResumoRegiao = {
  nome: string;
  celulas: number;
  membrosAtivos: number;
};

type ResumoMes = {
  chave: string;
  nome: string;
  entradas: number;
  saidas: number;
  saldo: number;
};

function CensoCelulas() {
  const {
    celulas,
    membrosCelula,
  } = useChamaFe();

  const agora =
    new Date();

  const anoAtual =
    agora.getFullYear();

  const mesAtual =
    agora.getMonth();

  /* ========================================
     AUXILIAR
  ======================================== */

  function criarDataISO(
    ano: number,
    mes: number,
    dia: number
  ) {
    const data =
      new Date(
        ano,
        mes,
        dia
      );

    const anoFormatado =
      data.getFullYear();

    const mesFormatado =
      String(
        data.getMonth() + 1
      ).padStart(
        2,
        "0"
      );

    const diaFormatado =
      String(
        data.getDate()
      ).padStart(
        2,
        "0"
      );

    return `${anoFormatado}-${mesFormatado}-${diaFormatado}`;
  }

  /* ========================================
     CÉLULAS
  ======================================== */

  const celulasAtivas =
    celulas.filter(
      (celula) =>
        celula.status ===
        "Ativa"
    );

  const idsCelulasAtivas =
    new Set(
      celulasAtivas.map(
        (celula) =>
          celula.id
      )
    );

  /* ========================================
     MEMBROS
  ======================================== */

  const membrosAtivos =
    membrosCelula.filter(
      (membro) =>
        membro.status ===
        "Ativo"
    );

  const membrosInativos =
    membrosCelula.filter(
      (membro) =>
        membro.status ===
        "Inativo"
    );

  const membrosAtivosEmCelulasAtivas =
    membrosAtivos.filter(
      (membro) =>
        idsCelulasAtivas.has(
          membro.celulaId
        )
    ).length;

  const mediaMembrosPorCelula =
    celulasAtivas.length === 0
      ? 0
      : membrosAtivosEmCelulasAtivas /
        celulasAtivas.length;

  /* ========================================
     PERÍODO ATUAL
  ======================================== */

  const inicioMesAtual =
    criarDataISO(
      anoAtual,
      mesAtual,
      1
    );

  const inicioProximoMes =
    criarDataISO(
      anoAtual,
      mesAtual + 1,
      1
    );

  const entradasMesAtual =
    membrosCelula.filter(
      (membro) =>
        membro.dataEntrada >=
          inicioMesAtual &&
        membro.dataEntrada <
          inicioProximoMes
    ).length;

  const saidasMesAtual =
    membrosCelula.filter(
      (membro) =>
        membro.dataSaida !==
          null &&
        membro.dataSaida >=
          inicioMesAtual &&
        membro.dataSaida <
          inicioProximoMes
    ).length;

  const saldoMesAtual =
    entradasMesAtual -
    saidasMesAtual;

  /* ========================================
     BASE NO INÍCIO DO MÊS
  ======================================== */

  const membrosInicioMes =
    membrosCelula.filter(
      (membro) => {
        const entrouAntes =
          membro.dataEntrada <
          inicioMesAtual;

        const naoSaiuAntes =
          membro.dataSaida ===
            null ||
          membro.dataSaida >=
            inicioMesAtual;

        return (
          entrouAntes &&
          naoSaiuAntes
        );
      }
    ).length;

  const taxaCrescimento =
    membrosInicioMes === 0
      ? null
      : (
          saldoMesAtual /
          membrosInicioMes
        ) *
        100;

  /* ========================================
     REGIÕES
  ======================================== */

  const regioesMap =
    new Map<
      string,
      ResumoRegiao
    >();

  celulas.forEach(
    (celula) => {
      const nomeRegiao =
        celula.regiao.trim() ||
        "Sem região";

      const chave =
        nomeRegiao.toLowerCase();

      const membrosAtivosCelula =
        membrosCelula.filter(
          (membro) =>
            membro.celulaId ===
              celula.id &&
            membro.status ===
              "Ativo"
        ).length;

      const existente =
        regioesMap.get(
          chave
        );

      if (existente) {
        existente.celulas +=
          1;

        existente.membrosAtivos +=
          membrosAtivosCelula;
      } else {
        regioesMap.set(
          chave,
          {
            nome:
              nomeRegiao,

            celulas:
              1,

            membrosAtivos:
              membrosAtivosCelula,
          }
        );
      }
    }
  );

  const resumoRegioes =
    Array.from(
      regioesMap.values()
    ).sort(
      (a, b) =>
        b.membrosAtivos -
        a.membrosAtivos
    );

  /* ========================================
     RANKING
  ======================================== */

  const rankingCelulas =
    celulas
      .map(
        (celula) => ({
          ...celula,

          membrosAtivos:
            membrosCelula.filter(
              (membro) =>
                membro.celulaId ===
                  celula.id &&
                membro.status ===
                  "Ativo"
            ).length,
        })
      )
      .sort(
        (a, b) =>
          b.membrosAtivos -
          a.membrosAtivos
      );

  /* ========================================
     HISTÓRICO 6 MESES
  ======================================== */

  const historicoMensal:
    ResumoMes[] = [];

  for (
    let indice = 5;
    indice >= 0;
    indice--
  ) {
    const data =
      new Date(
        anoAtual,
        mesAtual - indice,
        1
      );

    const ano =
      data.getFullYear();

    const mes =
      data.getMonth();

    const inicioMes =
      criarDataISO(
        ano,
        mes,
        1
      );

    const proximoMes =
      criarDataISO(
        ano,
        mes + 1,
        1
      );

    const entradas =
      membrosCelula.filter(
        (membro) =>
          membro.dataEntrada >=
            inicioMes &&
          membro.dataEntrada <
            proximoMes
      ).length;

    const saidas =
      membrosCelula.filter(
        (membro) =>
          membro.dataSaida !==
            null &&
          membro.dataSaida >=
            inicioMes &&
          membro.dataSaida <
            proximoMes
      ).length;

    historicoMensal.push({
      chave:
        `${ano}-${mes}`,

      nome:
        data.toLocaleDateString(
          "pt-BR",
          {
            month: "short",
            year: "numeric",
          }
        ),

      entradas,

      saidas,

      saldo:
        entradas - saidas,
    });
  }

  return (
    <div className="censo-page">

      <header className="censo-header">

        <div>

          <span className="censo-subtitulo">
            Células
          </span>

          <h1>
            Censo de Células
          </h1>

          <p>
            Indicadores atuais e
            histórico de movimentação
            dos membros.
          </p>

        </div>

      </header>

      {/* INDICADORES */}

      <section className="censo-cards">

        <div className="censo-card">

          <span>
            Células ativas
          </span>

          <strong>
            {
              celulasAtivas.length
            }
          </strong>

          <small>
            de {celulas.length} cadastradas
          </small>

        </div>

        <div className="censo-card">

          <span>
            Membros ativos
          </span>

          <strong>
            {
              membrosAtivos.length
            }
          </strong>

          <small>
            {
              membrosInativos.length
            }{" "}
            inativo(s)
          </small>

        </div>

        <div className="censo-card">

          <span>
            Média por célula ativa
          </span>

          <strong>
            {mediaMembrosPorCelula.toFixed(
              1
            )}
          </strong>

          <small>
            membros ativos
          </small>

        </div>

        <div className="censo-card">

          <span>
            Saldo neste mês
          </span>

          <strong
            className={
              saldoMesAtual < 0
                ? "censo-numero-negativo"
                : ""
            }
          >
            {saldoMesAtual > 0
              ? "+"
              : ""}
            {saldoMesAtual}
          </strong>

          <small>
            entradas menos saídas
          </small>

        </div>

      </section>

      {/* MINI CARDS */}

      <section className="censo-mini-cards">

        <div className="censo-mini-card">

          <span>
            Entradas no mês
          </span>

          <strong className="censo-entrada">
            {
              entradasMesAtual
            }
          </strong>

        </div>

        <div className="censo-mini-card">

          <span>
            Saídas no mês
          </span>

          <strong className="censo-saida">
            {
              saidasMesAtual
            }
          </strong>

        </div>

        <div className="censo-mini-card">

          <span>
            Crescimento líquido
          </span>

          <strong
            className={
              taxaCrescimento !==
                null &&
              taxaCrescimento < 0
                ? "censo-variacao-negativa"
                : "censo-variacao-positiva"
            }
          >
            {taxaCrescimento ===
            null
              ? "Sem base"
              : `${taxaCrescimento >= 0
                  ? "+"
                  : ""
                }${taxaCrescimento.toFixed(
                  1
                )}%`}
          </strong>

        </div>

        <div className="censo-mini-card">

          <span>
            Histórico total
          </span>

          <strong>
            {
              membrosCelula.length
            }
          </strong>

        </div>

      </section>

      {/* GRID */}

      <section className="censo-grid">

        <div className="censo-painel">

          <div className="censo-painel-header">

            <div>
              <h2>
                Membros por célula
              </h2>

              <p>
                Ranking atual de
                membros ativos.
              </p>
            </div>

          </div>

          {rankingCelulas.length ===
          0 ? (

            <div className="censo-empty">

              <h3>
                Nenhuma célula cadastrada
              </h3>

            </div>

          ) : (

            <div className="censo-ranking">

              {rankingCelulas.map(
                (
                  celula,
                  indice
                ) => (

                  <div
                    className="censo-ranking-item"
                    key={
                      celula.id
                    }
                  >

                    <div className="censo-ranking-posicao">
                      {indice + 1}
                    </div>

                    <div className="censo-ranking-info">

                      <strong>
                        {
                          celula.nome
                        }
                      </strong>

                      <span>
                        {celula.regiao}
                        {" • "}
                        {celula.status}
                      </span>

                    </div>

                    <div className="censo-ranking-total">

                      <strong>
                        {
                          celula.membrosAtivos
                        }
                      </strong>

                      <span>
                        ativos
                      </span>

                    </div>

                  </div>

                )
              )}

            </div>

          )}

        </div>

        <div className="censo-painel">

          <div className="censo-painel-header">

            <div>
              <h2>
                Distribuição por região
              </h2>

              <p>
                Membros ativos por
                região.
              </p>
            </div>

          </div>

          {resumoRegioes.length ===
          0 ? (

            <div className="censo-empty">

              <h3>
                Nenhuma região
              </h3>

            </div>

          ) : (

            <div className="censo-regioes">

              {resumoRegioes.map(
                (regiao) => (

                  <div
                    className="censo-regiao-item"
                    key={
                      regiao.nome
                    }
                  >

                    <div>

                      <strong>
                        {
                          regiao.nome
                        }
                      </strong>

                      <span>
                        {
                          regiao.celulas
                        }{" "}
                        célula(s)
                      </span>

                    </div>

                    <strong className="censo-regiao-membros">
                      {
                        regiao.membrosAtivos
                      }{" "}
                      ativo(s)
                    </strong>

                  </div>

                )
              )}

            </div>

          )}

        </div>

      </section>

      {/* HISTÓRICO */}

      <section className="censo-painel censo-historico-painel">

        <div className="censo-painel-header">

          <div>

            <h2>
              Movimentação dos últimos
              6 meses
            </h2>

            <p>
              Entradas, saídas e saldo
              mensal.
            </p>

          </div>

        </div>

        <div className="censo-historico-tabela">

          <div className="censo-historico-cabecalho">
            <span>Mês</span>
            <span>Entradas</span>
            <span>Saídas</span>
            <span>Saldo</span>
          </div>

          {historicoMensal.map(
            (item) => (

              <div
                className="censo-historico-linha"
                key={
                  item.chave
                }
              >

                <strong>
                  {item.nome}
                </strong>

                <span className="censo-entrada">
                  +{item.entradas}
                </span>

                <span className="censo-saida">
                  -{item.saidas}
                </span>

                <span
                  className={
                    item.saldo < 0
                      ? "censo-saldo-negativo"
                      : "censo-saldo-positivo"
                  }
                >
                  {item.saldo > 0
                    ? "+"
                    : ""}
                  {item.saldo}
                </span>

              </div>

            )
          )}

        </div>

      </section>

    </div>
  );
}

export default CensoCelulas;