import OrganizadorRelatorios from "../components/OrganizadorRelatorios";
import RelatorioEquipesEvento from "../components/RelatorioEquipesEvento";
import { useState } from "react";

import {
  useChamaFe,
} from "../contexts/ChamaFeContext";

import "./Relatorios.css";

type TipoRelatorio =
  | "geral"
  | "campistas"
  | "equipes"
  | "celulas"
  | "estoque";

function Relatorios() {
  const {
    eventos,
    campistas,
    servos,
    registrosReciclagem,
    escalas,
    celulas,
    membrosCelula,
    materiais,
    movimentacoesMaterial,
  } = useChamaFe();

  const [
    tipoRelatorio,
    setTipoRelatorio,
  ] = useState<TipoRelatorio>(
    "geral"
  );

  const [
    eventoSelecionado,
    setEventoSelecionado,
  ] = useState("todos");

  /* ========================================
     DATA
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
     BUSCAS
  ======================================== */

  function obterNomeEvento(
    id: number
  ) {
    return (
      eventos.find(
        (evento) =>
          evento.id === id
      )?.nome ??
      "Evento não encontrado"
    );
  }

  function obterNomeServo(
    id: number
  ) {
    return (
      servos.find(
        (servo) =>
          servo.id === id
      )?.nome ??
      "Servo não encontrado"
    );
  }

  /* ========================================
     ESTOQUE
  ======================================== */

  function calcularEstoque(
    materialId: number
  ) {
    return movimentacoesMaterial
      .filter(
        (movimentacao) =>
          movimentacao.materialId ===
          materialId
      )
      .reduce(
        (
          total,
          movimentacao
        ) => {
          if (
            movimentacao.tipo ===
            "Entrada"
          ) {
            return (
              total +
              movimentacao.quantidade
            );
          }

          return (
            total -
            movimentacao.quantidade
          );
        },
        0
      );
  }

  function obterSituacaoEstoque(
    materialId: number,
    estoqueMinimo: number
  ) {
    const estoque =
      calcularEstoque(
        materialId
      );

    if (estoque === 0) {
      return "Sem estoque";
    }

    if (
      estoque <=
      estoqueMinimo
    ) {
      return "Estoque baixo";
    }

    return "Normal";
  }

  /* ========================================
     RECICLAGEM DA ESCALA
  ======================================== */

  function possuiReciclagemValida(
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
     CONTADORES
  ======================================== */

  function contarCampistas(
    eventoId: number
  ) {
    return campistas.filter(
      (campista) =>
        campista.eventoId ===
        eventoId
    ).length;
  }

  function contarAprovados(
    eventoId: number
  ) {
    return campistas.filter(
      (campista) =>
        campista.eventoId ===
          eventoId &&
        campista.statusInscricao ===
          "Aprovado"
    ).length;
  }

  function contarMembrosAtivos(
    celulaId: number
  ) {
    return membrosCelula.filter(
      (membro) =>
        membro.celulaId ===
          celulaId &&
        membro.status ===
          "Ativo"
    ).length;
  }

  /* ========================================
     FILTROS
  ======================================== */

  const campistasFiltrados =
    eventoSelecionado ===
    "todos"
      ? campistas
      : campistas.filter(
          (campista) =>
            campista.eventoId ===
            Number(
              eventoSelecionado
            )
        );

  const escalasFiltradas =
    eventoSelecionado ===
    "todos"
      ? escalas
      : escalas.filter(
          (escala) =>
            escala.eventoId ===
            Number(
              eventoSelecionado
            )
        );

  /* ========================================
     RESUMO
  ======================================== */

  const campistasAprovados =
    campistas.filter(
      (campista) =>
        campista.statusInscricao ===
        "Aprovado"
    ).length;

  const membrosAtivos =
    membrosCelula.filter(
      (membro) =>
        membro.status ===
        "Ativo"
    ).length;

  const materiaisComAlerta =
    materiais.filter(
      (material) =>
        calcularEstoque(
          material.id
        ) <=
        material.estoqueMinimo
    ).length;

  /* ========================================
     CSV
  ======================================== */

  function escaparCSV(
    valor:
      | string
      | number
      | null
      | undefined
  ) {
    const texto =
      String(
        valor ?? ""
      );

    return `"${texto.replace(
      /"/g,
      '""'
    )}"`;
  }

  function baixarCSV(
    nomeArquivo: string,
    cabecalho: string[],
    linhas: (
      | string
      | number
      | null
      | undefined
    )[][]
  ) {
    const conteudo = [
      cabecalho
        .map(
          escaparCSV
        )
        .join(";"),

      ...linhas.map(
        (linha) =>
          linha
            .map(
              escaparCSV
            )
            .join(";")
      ),
    ].join("\n");

    /*
      BOM ajuda Excel a interpretar
      corretamente os acentos.
    */

    const blob =
      new Blob(
        [
          "\uFEFF",
          conteudo,
        ],
        {
          type:
            "text/csv;charset=utf-8;",
        }
      );

    const url =
      URL.createObjectURL(
        blob
      );

    const link =
      document.createElement(
        "a"
      );

    link.href = url;

    link.download =
      `${nomeArquivo}.csv`;

    document.body.appendChild(
      link
    );

    link.click();

    document.body.removeChild(
      link
    );

    URL.revokeObjectURL(
      url
    );
  }

  /* ========================================
     EXPORTAR RELATÓRIO
  ======================================== */

  function exportarCSV() {
    if (
      tipoRelatorio ===
      "geral"
    ) {
      baixarCSV(
        "chamafe_relatorio_geral",
        [
          "Indicador",
          "Quantidade",
        ],
        [
          [
            "Eventos",
            eventos.length,
          ],
          [
            "Campistas inscritos",
            campistas.length,
          ],
          [
            "Campistas aprovados",
            campistasAprovados,
          ],
          [
            "Servos cadastrados",
            servos.length,
          ],
          [
            "Escalas",
            escalas.length,
          ],
          [
            "Células",
            celulas.length,
          ],
          [
            "Membros ativos",
            membrosAtivos,
          ],
          [
            "Materiais cadastrados",
            materiais.length,
          ],
          [
            "Materiais com alerta",
            materiaisComAlerta,
          ],
        ]
      );

      return;
    }

    if (
      tipoRelatorio ===
      "campistas"
    ) {
      baixarCSV(
        "chamafe_campistas",
        [
          "Nome",
          "Idade",
          "Telefone",
          "Responsável",
          "Evento",
          "Status",
          "Histórico de saúde",
        ],
        campistasFiltrados.map(
          (campista) => [
            campista.nome,
            campista.idade,
            campista.telefone,
            campista.responsavel ||
              "-",

            obterNomeEvento(
              campista.eventoId
            ),

            campista.statusInscricao,

            campista.historicoSaude ||
              "-",
          ]
        )
      );

      return;
    }

    if (
      tipoRelatorio ===
      "equipes"
    ) {
      baixarCSV(
        "chamafe_equipes",
        [
          "Servo",
          "Evento",
          "Equipe",
          "Reciclagem",
        ],
        escalasFiltradas.map(
          (escala) => [
            obterNomeServo(
              escala.servoId
            ),

            obterNomeEvento(
              escala.eventoId
            ),

            escala.equipe,

            possuiReciclagemValida(
              escala.servoId,
              escala.eventoId
            )
              ? "Válida"
              : "Pendente",
          ]
        )
      );

      return;
    }

    if (
      tipoRelatorio ===
      "celulas"
    ) {
      baixarCSV(
        "chamafe_celulas",
        [
          "Célula",
          "Líder",
          "Supervisor",
          "Região",
          "Status",
          "Membros ativos",
        ],
        celulas.map(
          (celula) => [
            celula.nome,
            celula.lider,
            celula.supervisor,
            celula.regiao,
            celula.status,

            contarMembrosAtivos(
              celula.id
            ),
          ]
        )
      );

      return;
    }

    baixarCSV(
      "chamafe_estoque",
      [
        "Material",
        "Categoria",
        "Estoque atual",
        "Unidade",
        "Estoque mínimo",
        "Situação",
      ],
      materiais.map(
        (material) => [
          material.nome,
          material.categoria,

          calcularEstoque(
            material.id
          ),

          material.unidade,

          material.estoqueMinimo,

          obterSituacaoEstoque(
            material.id,
            material.estoqueMinimo
          ),
        ]
      )
    );
  }

  /* ========================================
     PDF / IMPRESSÃO
  ======================================== */

  function imprimirRelatorio() {
    window.print();
  }

  return (
    <OrganizadorRelatorios relatorioEquipes={<RelatorioEquipesEvento />}>
<div className="relatorios-page">

      {/* CABEÇALHO */}

      <header className="relatorios-header">

        <div>

          <span className="relatorios-subtitulo">
            Gestão
          </span>

          <h1>
            Relatórios
          </h1>

          <p>
            Consulte e exporte dados
            consolidados do ChamaFé.
          </p>

        </div>

        <div className="relatorios-acoes">

          <button
            type="button"
            className="relatorio-csv-button"
            onClick={
              exportarCSV
            }
          >
            Exportar CSV
          </button>

          <button
            type="button"
            className="relatorio-pdf-button"
            onClick={
              imprimirRelatorio
            }
          >
            Imprimir / Salvar PDF
          </button>

        </div>

      </header>

      {/* FILTROS */}

      <section className="relatorios-filtros">

        <div className="relatorios-campo">

          <label htmlFor="tipoRelatorio">
            Tipo de relatório
          </label>

          <select
            id="tipoRelatorio"
            value={
              tipoRelatorio
            }
            onChange={(event) => {
              setTipoRelatorio(
                event.target
                  .value as TipoRelatorio
              );

              setEventoSelecionado(
                "todos"
              );
            }}
          >

            <option value="geral">
              Resumo geral
            </option>

            <option value="campistas">
              Campistas
            </option>

            <option value="equipes">
              Equipes e servos
            </option>

            <option value="celulas">
              Células
            </option>

            <option value="estoque">
              Estoque
            </option>

          </select>

        </div>

        {(tipoRelatorio ===
          "campistas" ||
          tipoRelatorio ===
            "equipes") && (
          <div className="relatorios-campo">

            <label htmlFor="filtroEvento">
              Evento
            </label>

            <select
              id="filtroEvento"
              value={
                eventoSelecionado
              }
              onChange={(event) =>
                setEventoSelecionado(
                  event.target.value
                )
              }
            >

              <option value="todos">
                Todos os eventos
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
        )}

      </section>

      {/* =====================================
          RESUMO GERAL
      ====================================== */}

      {tipoRelatorio ===
        "geral" && (
        <>
          <section className="relatorios-resumo">

            <div className="relatorios-resumo-card">

              <span>
                Eventos
              </span>

              <strong>
                {
                  eventos.length
                }
              </strong>

            </div>

            <div className="relatorios-resumo-card">

              <span>
                Campistas
              </span>

              <strong>
                {campistas.length}
              </strong>

            </div>

            <div className="relatorios-resumo-card">

              <span>
                Servos
              </span>

              <strong>
                {servos.length}
              </strong>

            </div>

            <div className="relatorios-resumo-card">

              <span>
                Membros ativos
              </span>

              <strong>
                {membrosAtivos}
              </strong>

            </div>

          </section>

          <section className="relatorios-card">

            <div className="relatorios-card-header">

              <h2>
                Resumo dos eventos
              </h2>

              <span>
                {
                  eventos.length
                }{" "}
                evento(s)
              </span>

            </div>

            {eventos.length ===
            0 ? (

              <div className="relatorios-empty">

                Nenhum evento
                cadastrado.

              </div>

            ) : (

              <div className="relatorios-table-container">

                <table className="relatorios-table">

                  <thead>
                    <tr>
                      <th>Evento</th>
                      <th>Data</th>
                      <th>Inscritos</th>
                      <th>Aprovados</th>
                      <th>Capacidade</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>

                    {eventos.map(
                      (evento) => (

                        <tr
                          key={
                            evento.id
                          }
                        >

                          <td>
                            <strong>
                              {
                                evento.nome
                              }
                            </strong>
                          </td>

                          <td>
                            {formatarData(
                              evento.dataInicio
                            )}
                          </td>

                          <td>
                            {contarCampistas(
                              evento.id
                            )}
                          </td>

                          <td>
                            {contarAprovados(
                              evento.id
                            )}
                          </td>

                          <td>
                            {
                              evento.limiteParticipantes
                            }
                          </td>

                          <td>
                            {
                              evento.status
                            }
                          </td>

                        </tr>

                      )
                    )}

                  </tbody>

                </table>

              </div>

            )}

          </section>
        </>
      )}

      {/* =====================================
          CAMPISTAS
      ====================================== */}

      {tipoRelatorio ===
        "campistas" && (
        <section className="relatorios-card">

          <div className="relatorios-card-header">

            <h2>
              Relatório de campistas
            </h2>

            <span>
              {
                campistasFiltrados.length
              }{" "}
              registro(s)
            </span>

          </div>

          {campistasFiltrados.length ===
          0 ? (

            <div className="relatorios-empty">
              Nenhum campista encontrado.
            </div>

          ) : (

            <div className="relatorios-table-container">

              <table className="relatorios-table">

                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Idade</th>
                    <th>Evento</th>
                    <th>Status</th>
                    <th>Saúde</th>
                  </tr>
                </thead>

                <tbody>

                  {campistasFiltrados.map(
                    (campista) => (

                      <tr
                        key={
                          campista.id
                        }
                      >

                        <td>
                          <strong>
                            {
                              campista.nome
                            }
                          </strong>
                        </td>

                        <td>
                          {
                            campista.idade
                          }
                        </td>

                        <td>
                          {obterNomeEvento(
                            campista.eventoId
                          )}
                        </td>

                        <td>
                          {
                            campista.statusInscricao
                          }
                        </td>

                        <td>
                          {campista.historicoSaude ||
                            "Sem observações"}
                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

          )}

        </section>
      )}

      {/* =====================================
          EQUIPES
      ====================================== */}

      {tipoRelatorio ===
        "equipes" && (
        <section className="relatorios-card">

          <div className="relatorios-card-header">

            <h2>
              Equipes e servos
            </h2>

            <span>
              {
                escalasFiltradas.length
              }{" "}
              escala(s)
            </span>

          </div>

          {escalasFiltradas.length ===
          0 ? (

            <div className="relatorios-empty">
              Nenhuma escala encontrada.
            </div>

          ) : (

            <div className="relatorios-table-container">

              <table className="relatorios-table">

                <thead>
                  <tr>
                    <th>Servo</th>
                    <th>Evento</th>
                    <th>Equipe</th>
                    <th>Reciclagem</th>
                  </tr>
                </thead>

                <tbody>

                  {escalasFiltradas.map(
                    (escala) => {

                      const valida =
                        possuiReciclagemValida(
                          escala.servoId,
                          escala.eventoId
                        );

                      return (
                        <tr
                          key={
                            escala.id
                          }
                        >

                          <td>
                            {obterNomeServo(
                              escala.servoId
                            )}
                          </td>

                          <td>
                            {obterNomeEvento(
                              escala.eventoId
                            )}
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
                                  ? "relatorio-status relatorio-status-ok"
                                  : "relatorio-status relatorio-status-erro"
                              }
                            >
                              {valida
                                ? "Válida"
                                : "Pendente"}
                            </span>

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
      )}

      {/* =====================================
          CÉLULAS
      ====================================== */}

      {tipoRelatorio ===
        "celulas" && (
        <section className="relatorios-card">

          <div className="relatorios-card-header">

            <h2>
              Relatório de células
            </h2>

            <span>
              {
                celulas.length
              }{" "}
              célula(s)
            </span>

          </div>

          {celulas.length === 0 ? (

            <div className="relatorios-empty">
              Nenhuma célula cadastrada.
            </div>

          ) : (

            <div className="relatorios-table-container">

              <table className="relatorios-table">

                <thead>
                  <tr>
                    <th>Célula</th>
                    <th>Líder</th>
                    <th>Supervisor</th>
                    <th>Região</th>
                    <th>Membros ativos</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>

                  {celulas.map(
                    (celula) => (

                      <tr
                        key={
                          celula.id
                        }
                      >

                        <td>
                          <strong>
                            {
                              celula.nome
                            }
                          </strong>
                        </td>

                        <td>
                          {
                            celula.lider
                          }
                        </td>

                        <td>
                          {
                            celula.supervisor
                          }
                        </td>

                        <td>
                          {
                            celula.regiao
                          }
                        </td>

                        <td>
                          {contarMembrosAtivos(
                            celula.id
                          )}
                        </td>

                        <td>
                          {
                            celula.status
                          }
                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

          )}

        </section>
      )}

      {/* =====================================
          ESTOQUE
      ====================================== */}

      {tipoRelatorio ===
        "estoque" && (
        <section className="relatorios-card">

          <div className="relatorios-card-header">

            <h2>
              Relatório de estoque
            </h2>

            <span>
              {
                materiais.length
              }{" "}
              material(is)
            </span>

          </div>

          {materiais.length === 0 ? (

            <div className="relatorios-empty">
              Nenhum material cadastrado.
            </div>

          ) : (

            <div className="relatorios-table-container">

              <table className="relatorios-table">

                <thead>
                  <tr>
                    <th>Material</th>
                    <th>Categoria</th>
                    <th>Estoque atual</th>
                    <th>Mínimo</th>
                    <th>Situação</th>
                  </tr>
                </thead>

                <tbody>

                  {materiais.map(
                    (material) => {

                      const estoque =
                        calcularEstoque(
                          material.id
                        );

                      const situacao =
                        obterSituacaoEstoque(
                          material.id,
                          material.estoqueMinimo
                        );

                      return (
                        <tr
                          key={
                            material.id
                          }
                        >

                          <td>
                            <strong>
                              {
                                material.nome
                              }
                            </strong>
                          </td>

                          <td>
                            {
                              material.categoria
                            }
                          </td>

                          <td>
                            {estoque}{" "}
                            {
                              material.unidade
                            }
                          </td>

                          <td>
                            {
                              material.estoqueMinimo
                            }{" "}
                            {
                              material.unidade
                            }
                          </td>

                          <td>

                            <span
                              className={
                                situacao ===
                                "Normal"
                                  ? "relatorio-status relatorio-status-ok"
                                  : situacao ===
                                      "Estoque baixo"
                                    ? "relatorio-status relatorio-status-alerta"
                                    : "relatorio-status relatorio-status-erro"
                              }
                            >
                              {situacao}
                            </span>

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
      )}

    
      {null}
      </div>
</OrganizadorRelatorios>
  );
}

export default Relatorios;