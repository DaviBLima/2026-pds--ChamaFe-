import { useMemo, useState, type ReactNode } from "react";
import { useChamaFe } from "../contexts/ChamaFeContext";
import "./OrganizadorRelatorios.css";

type Categoria = "geral" | "eventos" | "equipes" | "servos" | "experiencia";
type ExperienciaBasica = { servoId: number; eventoId: number };
type ExperienciaConfirmada = ExperienciaBasica & { tipo: string; data: string };

const SECOES: { id: Categoria; titulo: string; descricao: string }[] = [
  { id: "geral", titulo: "Indicadores gerais", descricao: "Panorama do sistema e relatórios já existentes." },
  { id: "eventos", titulo: "Eventos", descricao: "Quantidade de eventos, situação e escalas vinculadas." },
  { id: "equipes", titulo: "Equipes", descricao: "Distribuição de escalas e relatório por evento." },
  { id: "servos", titulo: "Servos", descricao: "Atuação dos voluntários e situação da aptidão." },
  { id: "experiencia", titulo: "Experiência", descricao: "Ranking por categoria, baseado somente em serviço confirmado." },
];

const comparar = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
const dataLocal = () => {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
};
const formatarData = (valor: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(valor) ? `${valor.slice(8, 10)}/${valor.slice(5, 7)}/${valor.slice(0, 4)}` : "Não informada";

/**
 * Organiza a área de relatórios sem modificar as regras ou dados do Context.
 * A visualização anterior da página continua acessível em Indicadores gerais.
 */
export default function OrganizadorRelatorios({
  children,
  relatorioEquipes,
}: {
  children: ReactNode;
  relatorioEquipes?: ReactNode;
}) {
  const contexto = useChamaFe();
  const { eventos, escalas, servos } = contexto;
  const [categoria, setCategoria] = useState<Categoria>("geral");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtroRanking, setFiltroRanking] = useState("todos");
  const [buscaServo, setBuscaServo] = useState("");

  // Alguns projetos antigos não possuem a propriedade experiencias.
  // Nesse caso NÃO interpretamos escalas como participação comprovada.
  const registrosBrutos = (contexto as unknown as { experiencias?: unknown }).experiencias;
  const registros = useMemo<ExperienciaBasica[]>(() => {
    if (!Array.isArray(registrosBrutos)) return [];
    return registrosBrutos.filter((item): item is ExperienciaBasica =>
      typeof item === "object" && item !== null &&
      typeof item.servoId === "number" && Number.isInteger(item.servoId) &&
      typeof item.eventoId === "number" && Number.isInteger(item.eventoId));
  }, [registrosBrutos]);

  const hoje = dataLocal();
  const eventoPorId = useMemo(() => new Map(eventos.map((evento) => [evento.id, evento])), [eventos]);
  const servoPorId = useMemo(() => new Map(servos.map((servo) => [servo.id, servo])), [servos]);
  const contagemEscalas = useMemo(() => {
    const mapa = new Map<number, number>();
    escalas.forEach(({ eventoId }) => mapa.set(eventoId, (mapa.get(eventoId) ?? 0) + 1));
    return mapa;
  }, [escalas]);
  const confirmadas = useMemo<ExperienciaConfirmada[]>(() => {
    const unico = new Set<string>();
    const saida: ExperienciaConfirmada[] = [];
    for (const registro of registros) {
      const evento = eventoPorId.get(registro.eventoId);
      if (!servoPorId.has(registro.servoId) || !evento || evento.status !== "Encerrado" ||
          !evento.dataFim || evento.dataFim > hoje || evento.tipoEvento === "Reciclagem") continue;
      const chave = `${registro.servoId}:${registro.eventoId}`;
      if (unico.has(chave)) continue;
      unico.add(chave);
      saida.push({ servoId: registro.servoId, eventoId: registro.eventoId,
        tipo: String(evento.tipoEvento || "Sem categoria"), data: evento.dataFim });
    }
    return saida;
  }, [registros, eventoPorId, servoPorId, hoje]);

  const experienciaPorServo = useMemo(() => {
    const mapa = new Map<number, ExperienciaConfirmada[]>();
    confirmadas.forEach((item) => mapa.set(item.servoId, [...(mapa.get(item.servoId) ?? []), item]));
    return mapa;
  }, [confirmadas]);

  const tipos = useMemo(() => [...new Set(eventos
    .filter((e) => e.tipoEvento !== "Reciclagem")
    .map((e) => String(e.tipoEvento || "Sem categoria")))].sort(comparar.compare), [eventos]);
  const eventosFiltrados = useMemo(() => [...eventos]
    .filter((e) => e.tipoEvento !== "Reciclagem" && (filtroTipo === "todos" || String(e.tipoEvento) === filtroTipo))
    .sort((a, b) => String(b.dataInicio ?? "").localeCompare(String(a.dataInicio ?? "")) || comparar.compare(a.nome, b.nome)),
    [eventos, filtroTipo]);
  const relacaoServos = useMemo(() => [...servos]
    .filter((servo) => String(servo.nome ?? "").toLocaleLowerCase("pt-BR").includes(buscaServo.toLocaleLowerCase("pt-BR")))
    .sort((a, b) => (experienciaPorServo.get(b.id)?.length ?? 0) - (experienciaPorServo.get(a.id)?.length ?? 0) || comparar.compare(a.nome, b.nome)),
    [servos, buscaServo, experienciaPorServo]);
  const ranking = useMemo(() => [...servos].map((servo) => ({
    id: servo.id, nome: servo.nome, quantidade: (experienciaPorServo.get(servo.id) ?? [])
      .filter((exp) => filtroRanking === "todos" || exp.tipo === filtroRanking).length,
  })).filter((servo) => servo.quantidade > 0).sort((a, b) => b.quantidade - a.quantidade || comparar.compare(a.nome, b.nome)),
  [servos, experienciaPorServo, filtroRanking]);
  const porEquipe = useMemo(() => {
    const mapa = new Map<string, number>();
    escalas.forEach((e) => {
      const chave = String(e.equipe ?? "").trim() || "Sem equipe";
      mapa.set(chave, (mapa.get(chave) ?? 0) + 1);
    });
    return [...mapa.entries()].sort((a, b) => b[1] - a[1] || comparar.compare(a[0], b[0]));
  }, [escalas]);
  const anoMinimo = new Date().getFullYear() - 4;
  const aptos = [...experienciaPorServo.entries()].filter(([, lista]) => lista.some((e) =>
    Number(e.data.slice(0, 4)) >= anoMinimo)).length;
  const pendencias = escalas.filter((e) => !eventoPorId.has(e.eventoId) || !servoPorId.has(e.servoId)).length;
  const atuais = SECOES.find((item) => item.id === categoria)!;
  const indiceAtual = SECOES.findIndex((item) => item.id === categoria);

  return (
    <div className="chamafe-hub">
      <header className="chamafe-hub__cabecalho">
        <h1>Central de relatórios</h1>
        <p>Escolha a área que deseja consultar. Escala não equivale a participação confirmada.</p>
      </header>
      <nav className="chamafe-hub__abas" aria-label="Categorias dos relatórios" role="tablist">
        {SECOES.map((item, indice) => (
          <button key={item.id} type="button" id={`chamafe-tab-${item.id}`} role="tab"
            aria-selected={categoria === item.id} aria-controls="chamafe-painel"
            tabIndex={categoria === item.id ? 0 : -1}
            onKeyDown={(e: { key: string; preventDefault(): void }) => {
              if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
              e.preventDefault();
              const alvo = e.key === "Home" ? 0 : e.key === "End" ? SECOES.length - 1
                : (indice + (e.key === "ArrowRight" ? 1 : -1) + SECOES.length) % SECOES.length;
              setCategoria(SECOES[alvo].id);
              document.getElementById(`chamafe-tab-${SECOES[alvo].id}`)?.focus();
            }}
            className={categoria === item.id ? "chamafe-hub__aba chamafe-hub__aba--ativa" : "chamafe-hub__aba"}
            onClick={() => setCategoria(item.id)}>
            {item.titulo}
          </button>
        ))}
      </nav>
      <section id="chamafe-painel" role="tabpanel" aria-labelledby={`chamafe-tab-${SECOES[indiceAtual].id}`} className="chamafe-hub__painel">
        <header className="chamafe-hub__secao-titulo"><h2>{atuais.titulo}</h2><p>{atuais.descricao}</p></header>

        {categoria === "geral" && <>
          <div className="chamafe-hub__indicadores">
            <div><strong>{eventos.filter((e) => e.tipoEvento !== "Reciclagem").length}</strong><span>Eventos</span></div>
            <div><strong>{servos.length}</strong><span>Servos cadastrados</span></div>
            <div><strong>{escalas.length}</strong><span>Escalas</span></div>
            <div><strong>{pendencias}</strong><span>Referências a conferir</span></div>
          </div>
          {pendencias > 0 && <p className="chamafe-hub__aviso" role="alert">Existem {pendencias} escalas com servo ou evento inexistente. Revise antes de emitir relatórios oficiais.</p>}
          <div className="chamafe-hub__legado">{children}</div>
        </>}

        {categoria === "eventos" && <>
          <div className="chamafe-hub__controles">
            <label htmlFor="hub-tipo-evento">Categoria do evento</label>
            <select id="hub-tipo-evento" value={filtroTipo} onChange={(e: { target: { value: string } }) => setFiltroTipo(e.target.value)}>
              <option value="todos">Todas as categorias</option>
              {tipos.map((tipo) => <option value={tipo} key={tipo}>{tipo}</option>)}
            </select>
          </div>
          <p className="chamafe-hub__resumo">{eventosFiltrados.length} evento(s) e {eventosFiltrados.reduce((soma, e) => soma + (contagemEscalas.get(e.id) ?? 0), 0)} escala(s) na seleção.</p>
          {eventosFiltrados.length ? <div className="chamafe-hub__tabela-area"><table><thead><tr><th>Evento</th><th>Categoria</th><th>Situação</th><th>Início</th><th>Escalas</th></tr></thead>
            <tbody>{eventosFiltrados.map((e) => <tr key={e.id}><td>{e.nome}</td><td>{e.tipoEvento}</td><td>{e.status}</td><td>{formatarData(String(e.dataInicio ?? ""))}</td><td>{contagemEscalas.get(e.id) ?? 0}</td></tr>)}</tbody></table></div>
            : <p>Nenhum evento encontrado para a categoria selecionada.</p>}
        </>}

        {categoria === "equipes" && <>
          {relatorioEquipes ?? <p>O relatório detalhado de equipes ainda não está instalado. O resumo abaixo usa as escalas cadastradas.</p>}
          <h3>Distribuição geral das escalas por equipe</h3>
          {porEquipe.length ? <div className="chamafe-hub__tabela-area"><table><thead><tr><th>Equipe</th><th>Escalas</th></tr></thead>
            <tbody>{porEquipe.map(([nome, numero]) => <tr key={nome}><td>{nome}</td><td>{numero}</td></tr>)}</tbody></table></div>
            : <p>Não há escalas cadastradas.</p>}
        </>}

        {categoria === "servos" && <>
          <div className="chamafe-hub__indicadores">
            <div><strong>{servos.length}</strong><span>Servos</span></div>
            <div><strong>{aptos}</strong><span>Com serviço confirmado recente</span></div>
            <div><strong>{servos.length - aptos}</strong><span>Sem confirmação recente</span></div>
          </div>
          <p className="chamafe-hub__nota">Aptidão estimada a partir de experiência confirmada nos últimos cinco anos-calendário; exceções de primeira escala supervisionada não estão incluídas.</p>
          <div className="chamafe-hub__controles"><label htmlFor="hub-busca-servo">Buscar servo pelo nome</label>
            <input id="hub-busca-servo" value={buscaServo} onChange={(e: { target: { value: string } }) => setBuscaServo(e.target.value)} placeholder="Digite um nome" /></div>
          {relacaoServos.length ? <div className="chamafe-hub__tabela-area"><table><thead><tr><th>Servo</th><th>Experiências confirmadas</th><th>Último evento confirmado</th><th>Experiência recente</th></tr></thead>
            <tbody>{relacaoServos.map((servo) => {
              const experiencias = experienciaPorServo.get(servo.id) ?? [];
              const ultima = [...experiencias].sort((a, b) => b.data.localeCompare(a.data))[0];
              const recente = experiencias.some((e) => Number(e.data.slice(0, 4)) >= anoMinimo);
              return <tr key={servo.id}><td>{servo.nome}</td><td>{experiencias.length}</td><td>{ultima ? formatarData(ultima.data) : "Sem registro"}</td><td>{recente ? "Sim" : "Não"}</td></tr>;
            })}</tbody></table></div> : <p>Nenhum servo encontrado.</p>}
        </>}

        {categoria === "experiencia" && <>
          <p className="chamafe-hub__nota">O ranking considera cada evento encerrado e confirmado uma única vez por servo. Escalas pendentes, faltas, cancelamentos e eventos fictícios de reciclagem não contam.</p>
          <div className="chamafe-hub__controles"><label htmlFor="hub-tipo-ranking">Categoria da experiência</label>
            <select id="hub-tipo-ranking" value={filtroRanking} onChange={(e: { target: { value: string } }) => setFiltroRanking(e.target.value)}>
              <option value="todos">Todas as categorias</option>
              {tipos.map((tipo) => <option value={tipo} key={tipo}>{tipo}</option>)}
            </select></div>
          <p className="chamafe-hub__resumo">{ranking.length} servo(s) com experiência na categoria e {ranking.reduce((n, item) => n + item.quantidade, 0)} serviço(s) confirmado(s).</p>
          {ranking.length ? <div className="chamafe-hub__tabela-area"><table><thead><tr><th>Posição</th><th>Servo</th><th>Eventos trabalhados</th></tr></thead>
            <tbody>{ranking.map((item, indice) => <tr key={item.id}><td>{indice + 1}º</td><td>{item.nome}</td><td>{item.quantidade}</td></tr>)}</tbody></table></div>
            : <p>Nenhuma experiência confirmada disponível para esta seleção. Não serão utilizadas escalas como substitutas.</p>}
        </>}
      </section>
    </div>
  );
}
