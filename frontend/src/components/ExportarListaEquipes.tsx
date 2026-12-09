import { useState } from "react";
import { useChamaFe } from "../contexts/ChamaFeContext";
import type { Escala } from "../contexts/ChamaFeContext";
import "./ExportarListaEquipes.css";

type Props = {
  /** A lista recebida já deve respeitar os filtros visíveis em Equipes. */
  escalas: readonly Escala[];
  eventoSelecionado: string;
  equipeSelecionada: string;
};

type Linha = {
  idEscala: number;
  nomeEvento: string;
  tipoEvento: string;
  dataInicio: string;
  equipe: string;
  nomeServo: string;
};

const comparador = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

function exibirData(data: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(data)
    ? `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`
    : data || "Data não informada";
}

/** Evita que campos começando em =, +, - ou @ executem fórmulas em planilhas. */
function campoCSV(valor: string | number): string {
  const texto = String(valor);
  const protegido = /^[\u0000-\u0020]*[=+\-@]/.test(texto) ? `'${texto}` : texto;
  return `"${protegido.replace(/"/g, '""')}"`;
}

function escaparHtml(valor: string | number): string {
  return String(valor).replace(/[&<>"']/g, (caractere) => {
    const mapa: Record<string, string> = {
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    };
    return mapa[caractere];
  });
}

function nomeSeguroArquivo(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 55) || "eventos";
}

export default function ExportarListaEquipes({
  escalas,
  eventoSelecionado,
  equipeSelecionada,
}: Props) {
  const { servos, eventos } = useChamaFe();
  const [mensagem, setMensagem] = useState("");

  const mapaServos = new Map(servos.map((servo) => [servo.id, servo]));
  const mapaEventos = new Map(eventos.map((evento) => [evento.id, evento]));
  const linhas: Linha[] = escalas.map((escala) => {
    const evento = mapaEventos.get(escala.eventoId);
    const servo = mapaServos.get(escala.servoId);
    return {
      idEscala: escala.id,
      nomeEvento: evento?.nome ?? `Evento não encontrado (ID ${escala.eventoId})`,
      tipoEvento: evento?.tipoEvento ?? "Desconhecido",
      dataInicio: evento?.dataInicio ?? "",
      equipe: escala.equipe?.trim() || "Sem equipe",
      nomeServo: servo?.nome ?? `Servo não encontrado (ID ${escala.servoId})`,
    };
  }).sort((a, b) =>
    comparador.compare(a.nomeEvento, b.nomeEvento) ||
    comparador.compare(a.equipe, b.equipe) ||
    comparador.compare(a.nomeServo, b.nomeServo) ||
    a.idEscala - b.idEscala
  );

  const evento = eventos.find((item) => String(item.id) === eventoSelecionado);
  const resumoEvento = eventoSelecionado === "todos"
    ? "Todos os eventos"
    : eventoSelecionado === "__sem_evento__"
      ? "Eventos não encontrados"
      : evento?.nome ?? "Evento selecionado não encontrado";
  const resumoEquipe = equipeSelecionada === "__todas_equipes__"
    ? "Todas as equipes"
    : equipeSelecionada;

  function exportarCSV() {
    if (!linhas.length) return;
    const cabecalho = ["Evento", "Tipo de evento", "Data de início", "Equipe", "Servo", "ID da escala"];
    const conteudo = [
      cabecalho.map(campoCSV).join(";"),
      ...linhas.map((linha) => [
        linha.nomeEvento, linha.tipoEvento, exibirData(linha.dataInicio),
        linha.equipe, linha.nomeServo, linha.idEscala,
      ].map(campoCSV).join(";")),
    ].join("\r\n");
    const blob = new Blob(["\uFEFF", conteudo], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dataHoje = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `chamafe-escalas-${nomeSeguroArquivo(resumoEvento)}-${dataHoje}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMensagem(`Arquivo CSV preparado com ${linhas.length} escala(s).`);
  }

  function prepararImpressao() {
    if (!linhas.length) return;
    const janela = window.open("", "_blank", "width=980,height=720");
    if (!janela) {
      setMensagem("O navegador bloqueou a nova aba. Permita pop-ups para imprimir.");
      return;
    }
    const geradoEm = new Date().toLocaleString("pt-BR");
    const linhasHtml = linhas.map((linha) => `
      <tr>
        <td>${escaparHtml(linha.nomeEvento)}</td>
        <td>${escaparHtml(linha.equipe)}</td>
        <td>${escaparHtml(linha.nomeServo)}</td>
        <td>${escaparHtml(exibirData(linha.dataInicio))}</td>
      </tr>`).join("");
    const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>ChamaFé — Lista de escalas</title>
<style>
  body{font:14px Arial,sans-serif; margin:28px; color:#18212c}
  h1{font-size:23px;margin:0 0 10px}p{line-height:1.4}
  table{border-collapse:collapse;width:100%;font-size:12px;margin-top:18px}
  th,td{border:1px solid #b9c1cb;padding:7px 9px;text-align:left;vertical-align:top}
  th{background:#edf1f5}tr{break-inside:avoid}thead{display:table-header-group}
  .acoes{margin-bottom:22px}.acoes button{border:0;padding:10px 16px;background:#24364d;color:white;border-radius:6px;cursor:pointer}
  .nota{font-size:11px;color:#475569;margin-top:16px}
  @media print{.acoes{display:none}body{margin:12mm}@page{size:A4 landscape;margin:12mm}}
</style></head><body>
<div class="acoes"><button type="button" onclick="window.print()">Imprimir / salvar em PDF</button></div>
<h1>ChamaFé — Lista de escalas</h1>
<p><b>Evento:</b> ${escaparHtml(resumoEvento)}<br>
<b>Equipe:</b> ${escaparHtml(resumoEquipe)}<br>
<b>Quantidade:</b> ${linhas.length} escala(s)<br>
<b>Gerado em:</b> ${escaparHtml(geradoEm)}</p>
<table><thead><tr><th>Evento</th><th>Equipe</th><th>Servo</th><th>Data do evento</th></tr></thead>
<tbody>${linhasHtml}</tbody></table>
<p class="nota">Esta é uma lista de pessoas escaladas. Não comprova comparecimento ou trabalho realizado.</p>
</body></html>`;
    janela.document.open();
    janela.document.write(html);
    janela.document.close();
    janela.focus();
    setMensagem("Lista aberta em nova aba. Use 'Imprimir / salvar em PDF'.");
  }

  return (
    <div className="chamafe-exportar-equipes" aria-label="Exportação das escalas filtradas">
      <div className="chamafe-exportar-equipes__descricao">
        <strong>Exportar lista de equipes</strong>
        <span>
          {resumoEvento} · {resumoEquipe} · {linhas.length} escala(s)
        </span>
      </div>
      <div className="chamafe-exportar-equipes__acoes">
        <button type="button" onClick={exportarCSV} disabled={linhas.length === 0}>
          Baixar CSV
        </button>
        <button type="button" onClick={prepararImpressao} disabled={linhas.length === 0}>
          Visualizar / imprimir
        </button>
      </div>
      <small>Exporta apenas a seleção exibida. Escala não equivale a participação confirmada.</small>
      {mensagem && <p role="status" className="chamafe-exportar-equipes__mensagem">{mensagem}</p>}
    </div>
  );
}
