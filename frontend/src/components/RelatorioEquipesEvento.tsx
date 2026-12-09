import { useMemo, useState } from "react";
import { useChamaFe } from "../contexts/ChamaFeContext";
import "./RelatorioEquipesEvento.css";

type Linha = {
  id: number;
  eventoId: number;
  servoId: number;
  evento: string;
  tipo: string;
  data: string;
  equipe: string;
  servo: string;
  referenciaInvalida: boolean;
};

const TODOS_EVENTOS = "__todos_eventos__";
const SEM_EVENTO = "__evento_ausente__";
const TODAS_EQUIPES = "__todas_equipes__";
const SEM_EQUIPE = "Sem equipe";
const comparar = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

function exibirData(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    : iso || "Não informada";
}

function campoCSV(valor: string | number): string {
  const texto = String(valor);
  // Proteção contra execução acidental de fórmulas por planilhas.
  const seguro = /^[\s\u0000-\u001f]*[=+\-@]/u.test(texto) ? `'${texto}` : texto;
  return `"${seguro.replace(/"/g, '""')}"`;
}

function htmlSeguro(valor: string | number): string {
  return String(valor).replace(/[&<>"']/g, (c) => {
    const mapa: Record<string, string> = {
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    };
    return mapa[c];
  });
}

function nomeArquivo(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    .slice(0, 60) || "eventos";
}

function dataLocal(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
}

function salvarCSV(nome: string, cabecalho: string[], registros: (string | number)[][]): void {
  const texto = [cabecalho, ...registros]
    .map((linha) => linha.map(campoCSV).join(";"))
    .join("\r\n");
  const blob = new Blob(["\uFEFF", texto], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nome}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function RelatorioEquipesEvento() {
  const { eventos, escalas, servos } = useChamaFe();
  const [eventoId, setEventoId] = useState(TODOS_EVENTOS);
  const [equipeNome, setEquipeNome] = useState(TODAS_EQUIPES);
  const [mensagem, setMensagem] = useState("");

  const eventoPorId = useMemo(() => new Map(eventos.map((item) => [item.id, item])), [eventos]);
  const servoPorId = useMemo(() => new Map(servos.map((item) => [item.id, item])), [servos]);
  const eventosOrdenados = useMemo(() => [...eventos].sort((a, b) =>
    String(b.dataInicio ?? "").localeCompare(String(a.dataInicio ?? "")) ||
    comparar.compare(a.nome, b.nome)
  ), [eventos]);

  const semEvento = useMemo(
    () => escalas.filter((item) => !eventoPorId.has(item.eventoId)),
    [escalas, eventoPorId]
  );
  const escalasDoEvento = useMemo(() => {
    if (eventoId === TODOS_EVENTOS) return escalas;
    if (eventoId === SEM_EVENTO) return semEvento;
    return escalas.filter((item) => String(item.eventoId) === eventoId);
  }, [eventoId, escalas, semEvento]);

  const distribuicao = useMemo(() => {
    const contagem = new Map<string, number>();
    for (const item of escalasDoEvento) {
      const equipe = String(item.equipe ?? "").trim() || SEM_EQUIPE;
      contagem.set(equipe, (contagem.get(equipe) ?? 0) + 1);
    }
    return [...contagem.entries()].sort((a, b) => b[1] - a[1] || comparar.compare(a[0], b[0]));
  }, [escalasDoEvento]);

  const equipeEfetiva = equipeNome === TODAS_EQUIPES || distribuicao.some(([nome]) => nome === equipeNome)
    ? equipeNome : TODAS_EQUIPES;
  const linhas = useMemo<Linha[]>(() => escalasDoEvento
    .filter((item) => equipeEfetiva === TODAS_EQUIPES || (String(item.equipe ?? "").trim() || SEM_EQUIPE) === equipeEfetiva)
    .map((item) => {
      const evento = eventoPorId.get(item.eventoId);
      const servo = servoPorId.get(item.servoId);
      return {
        id: item.id,
        eventoId: item.eventoId,
        servoId: item.servoId,
        evento: evento?.nome ?? `Evento não encontrado (ID ${item.eventoId})`,
        tipo: evento?.tipoEvento ?? "Não identificado",
        data: evento?.dataInicio ?? "",
        equipe: String(item.equipe ?? "").trim() || SEM_EQUIPE,
        servo: servo?.nome ?? `Servo não encontrado (ID ${item.servoId})`,
        referenciaInvalida: !evento || !servo,
      };
    })
    .sort((a, b) => comparar.compare(a.evento, b.evento) ||
      comparar.compare(a.equipe, b.equipe) || comparar.compare(a.servo, b.servo) || a.id - b.id),
    [escalasDoEvento, equipeEfetiva, eventoPorId, servoPorId]);

  const eventoSelecionado = eventos.find((item) => String(item.id) === eventoId);
  const tituloEvento = eventoId === TODOS_EVENTOS ? "Todos os eventos"
    : eventoId === SEM_EVENTO ? "Eventos não encontrados"
      : eventoSelecionado?.nome ?? "Evento não encontrado";
  const tituloEquipe = equipeEfetiva === TODAS_EQUIPES ? "Todas as equipes" : equipeEfetiva;
  const servosUnicos = new Set(linhas.map((item) => item.servoId)).size;
  const equipesUnicas = new Set(linhas.map((item) => item.equipe)).size;
  const referenciasInvalidas = linhas.filter((item) => item.referenciaInvalida).length;
  const repetidas = linhas.length - new Set(linhas.map((item) => `${item.eventoId}:${item.servoId}`)).size;
  const baseNome = `chamafe-escalas-${nomeArquivo(tituloEvento)}-${dataLocal()}`;

  function baixarDetalhamento() {
    if (linhas.length === 0) return;
    salvarCSV(baseNome, ["Evento", "Tipo", "Data início", "Equipe", "Servo", "ID da escala"],
      linhas.map((item) => [item.evento, item.tipo, exibirData(item.data), item.equipe, item.servo, item.id]));
    setMensagem(`CSV gerado com ${linhas.length} escala(s).`);
  }

  function baixarResumo() {
    if (distribuicao.length === 0) return;
    salvarCSV(`${baseNome}-resumo`, ["Evento", "Equipe", "Escalas"],
      distribuicao.map(([nome, quantidade]) => [tituloEvento, nome, quantidade]));
    setMensagem(`Resumo gerado com ${distribuicao.length} equipe(s).`);
  }

  function imprimir() {
    if (linhas.length === 0) return;
    const popup = window.open("", "_blank", "width=1050,height=760");
    if (!popup) {
      setMensagem("O navegador bloqueou a nova aba. Autorize pop-ups para imprimir.");
      return;
    }
    const resumoHtml = distribuicao
      .map(([nome, quantidade]) => `<tr><td>${htmlSeguro(nome)}</td><td>${quantidade}</td></tr>`).join("");
    const detalhesHtml = linhas
      .map((item) => `<tr><td>${htmlSeguro(item.evento)}</td><td>${htmlSeguro(item.equipe)}</td><td>${htmlSeguro(item.servo)}</td><td>${htmlSeguro(exibirData(item.data))}</td></tr>`).join("");
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>ChamaFé — Relatório de equipes</title>
<style>body{font:13px Arial,sans-serif;color:#1b2735;margin:25px}h1{font-size:22px}h2{font-size:17px;margin-top:25px}table{border-collapse:collapse;width:100%;margin:10px 0 16px}th,td{border:1px solid #bfc6ce;padding:7px;text-align:left}th{background:#eef1f4}thead{display:table-header-group}tr{break-inside:avoid}.toolbar{margin-bottom:20px}.toolbar button{padding:10px 14px;cursor:pointer}.nota{font-size:11px;color:#555}@media print{.toolbar{display:none}body{margin:12mm}@page{size:A4 landscape;margin:12mm}}</style>
</head><body><div class="toolbar"><button onclick="window.print()">Imprimir / salvar PDF</button></div>
<h1>ChamaFé — Relatório de equipes</h1><p><b>Evento:</b> ${htmlSeguro(tituloEvento)}<br><b>Equipe:</b> ${htmlSeguro(tituloEquipe)}<br><b>Escalas:</b> ${linhas.length} · <b>Servos distintos:</b> ${servosUnicos} · <b>Equipes:</b> ${equipesUnicas}<br><b>Emitido em:</b> ${htmlSeguro(new Date().toLocaleString("pt-BR"))}</p>
<h2>Distribuição de escalas por equipe no evento selecionado</h2><table><thead><tr><th>Equipe</th><th>Escalas</th></tr></thead><tbody>${resumoHtml}</tbody></table>
<h2>Relação de escalas filtradas</h2><table><thead><tr><th>Evento</th><th>Equipe</th><th>Servo</th><th>Data de início</th></tr></thead><tbody>${detalhesHtml}</tbody></table>
<p class="nota">As escalas representam designações de servos, não comprovantes de comparecimento. Inconsistências de cadastro exigem conferência.</p></body></html>`;
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    setMensagem("Relatório aberto em nova aba para impressão ou PDF.");
  }

  return (
    <section className="chamafe-relatorio-equipes" aria-label="Relatório de equipes por evento">
      <header className="chamafe-relatorio-equipes__cabecalho">
        <h2>Relatório de equipes por evento</h2>
        <p>Consulte escalas, veja a distribuição por equipe e exporte os registros para a coordenação.</p>
      </header>

      <div className="chamafe-relatorio-equipes__filtros">
        <div className="chamafe-relatorio-equipes__campo">
          <label htmlFor="relatorio-equipes-evento">Evento</label>
          <select id="relatorio-equipes-evento" value={eventoId}
            onChange={(e: { target: { value: string } }) => { setEventoId(e.target.value); setEquipeNome(TODAS_EQUIPES); setMensagem(""); }}>
            <option value={TODOS_EVENTOS}>Todos os eventos ({escalas.length} escalas)</option>
            {eventosOrdenados.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.nome} — {item.tipoEvento} ({escalas.filter((escala) => escala.eventoId === item.id).length})
              </option>
            ))}
            {semEvento.length > 0 && <option value={SEM_EVENTO}>Eventos não encontrados ({semEvento.length})</option>}
          </select>
        </div>
        <div className="chamafe-relatorio-equipes__campo">
          <label htmlFor="relatorio-equipes-equipe">Equipe</label>
          <select id="relatorio-equipes-equipe" value={equipeEfetiva}
            onChange={(e: { target: { value: string } }) => { setEquipeNome(e.target.value); setMensagem(""); }}>
            <option value={TODAS_EQUIPES}>Todas as equipes ({escalasDoEvento.length})</option>
            {distribuicao.map(([nome, quantidade]) => <option key={nome} value={nome}>{nome} ({quantidade})</option>)}
          </select>
        </div>
      </div>

      <div className="chamafe-relatorio-equipes__indicadores" aria-label="Indicadores das escalas filtradas">
        <div><strong>{linhas.length}</strong><span>Escalas</span></div>
        <div><strong>{servosUnicos}</strong><span>Servos distintos</span></div>
        <div><strong>{equipesUnicas}</strong><span>Equipes</span></div>
        <div><strong>{referenciasInvalidas + repetidas}</strong><span>Ocorrências a conferir</span></div>
      </div>

      {referenciasInvalidas + repetidas > 0 && (
        <p role="alert" className="chamafe-relatorio-equipes__alerta">
          Encontradas {referenciasInvalidas} escala(s) com referência ausente e {repetidas} registro(s) repetido(s) por servo/evento. Confira esses dados antes de usar o relatório oficialmente.
        </p>
      )}

      <div className="chamafe-relatorio-equipes__acoes">
        <button type="button" disabled={linhas.length === 0} onClick={baixarDetalhamento}>Exportar escalas (CSV)</button>
        <button type="button" disabled={distribuicao.length === 0} onClick={baixarResumo}>Exportar resumo por equipe (CSV)</button>
        <button type="button" disabled={linhas.length === 0} onClick={imprimir}>Imprimir / salvar PDF</button>
      </div>
      {mensagem && <p role="status" className="chamafe-relatorio-equipes__mensagem">{mensagem}</p>}
      <p className="chamafe-relatorio-equipes__nota">Escalas não comprovam participação. Este relatório não inclui CPF, telefones ou informações de saúde.</p>

      <h3>Distribuição por equipe</h3>
      {distribuicao.length === 0 ? (
        <p>Nenhuma escala encontrada para esta seleção.</p>
      ) : (
        <div className="chamafe-relatorio-equipes__distribuicao">
          {distribuicao.map(([nome, quantidade]) => (
            <div key={nome}><span>{nome}</span><strong>{quantidade} escala(s)</strong></div>
          ))}
        </div>
      )}

      <h3>Escalas selecionadas</h3>
      {linhas.length === 0 ? (
        <p>Nenhuma escala encontrada.</p>
      ) : (
        <>
          <div className="chamafe-relatorio-equipes__tabela-area">
            <table>
              <thead><tr><th>Evento</th><th>Equipe</th><th>Servo</th><th>Data</th></tr></thead>
              <tbody>
                {linhas.slice(0, 100).map((item) => (
                  <tr key={item.id}>
                    <td>{item.evento}</td>
                    <td>{item.equipe}</td>
                    <td>{item.servo}</td>
                    <td>{exibirData(item.data)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {linhas.length > 100 && <p className="chamafe-relatorio-equipes__nota">Exibindo as primeiras 100 escalas na tela. O CSV e a impressão incluem todas as {linhas.length} escalas filtradas.</p>}
        </>
      )}
    </section>
  );
}
