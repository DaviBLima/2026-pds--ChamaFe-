import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import './OperacaoEquipes.css';

type Evento = { id: number; nome: string; data_inicio: string; data_fim: string; status: string; tipo_evento: string; tipo_evento_id: number };
type Servo = { id: number; nome: string; apto: boolean; total_experiencias: number };
type Escala = { id: number; servo_id: number; servo_nome: string; equipe: string; apto: boolean };
type Presenca = { id: number; servo_id: number; nome_servo: string; situacao: string; observacao: string };
type Experiencia = { id: number; servo_id: number; nome_servo: string; funcao: string; origem: string; confirmado_em: string };
type LinhaConciliacao = {servo_id:number; servo_nome:string; escalas:number; apontamentos:number; trabalhou:number; experiencias:number; origens:string};
type Conciliacao = {eventoId:number; limite:number; parcial:boolean; linhas:LinhaConciliacao[]; observacao:string};
function alertasConciliacao(l: LinhaConciliacao): string[] {
  const a: string[] = [];
  if (l.apontamentos > 1) a.push('Mais de um apontamento');
  if (l.apontamentos > 0 && l.escalas === 0) a.push('Apontamento sem escala');
  if (l.escalas > 0 && l.apontamentos === 0) a.push('Escala sem apontamento');
  if (l.trabalhou > 0 && l.experiencias === 0) a.push('Trabalho confirmado sem experiência');
  if (l.trabalhou === 0 && l.experiencias > 0) a.push('Experiência sem confirmação de trabalho; verificar origem');
  if (l.experiencias > 1) a.push('Múltiplas experiências; verificar se são legítimas');
  return a;
}
type Ranking = { servo_id: number; nome_servo: string; experiencias: number; posicao: number; tipo_evento: string };
const API = '/api';
async function req<T>(rota: string, metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET', dados?: unknown): Promise<T> {
  const r = await fetch(API + rota, {
    method: metodo, credentials: 'include',
    headers: metodo === 'GET' ? undefined : {'Content-Type':'application/json','X-ChamaFe-Request':'1'},
    body: dados === undefined ? undefined : JSON.stringify(dados),
  });
  const x: unknown = await r.json().catch(() => null);
  if (!r.ok) {
    const mensagem = x && typeof x === 'object' && 'message' in x ? (x as {message: string | string[]}).message : `Erro HTTP ${r.status}`;
    throw new Error(Array.isArray(mensagem) ? mensagem.join('; ') : String(mensagem));
  }
  return x as T;
}
function dataBR(v: string): string { return v ? v.slice(0,10).split('-').reverse().join('/') : '—'; }
const dataHoje = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };

export default function OperacaoEquipes() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [servos, setServos] = useState<Servo[]>([]);
  const [buscaServo, setBuscaServo] = useState('');
  const [eventoId, setEventoId] = useState(0);
  const [escalas, setEscalas] = useState<Escala[]>([]);
  const [presencas, setPresencas] = useState<Presenca[]>([]);
  const [experiencias, setExperiencias] = useState<Experiencia[]>([]);
  const [ranking, setRanking] = useState<Ranking[]>([]);
  const [conciliacao, setConciliacao] = useState<Conciliacao | null>(null);
  const [erroConciliacao, setErroConciliacao] = useState('');
  const [servoEscala, setServoEscala] = useState('');
  const [equipe, setEquipe] = useState('');
  const [servoPresenca, setServoPresenca] = useState('');
  const [situacao, setSituacao] = useState('Trabalhou');
  const [observacao, setObservacao] = useState('');
  const [correcao, setCorrecao] = useState<null | { id:number; situacaoAnterior:string; observacaoAnterior:string; situacao:string; observacao:string; justificativa:string }>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [tarefa, setTarefa] = useState<'ver' | 'adicionar' | 'presenca'>('ver');
  const [carregandoEvento, setCarregandoEvento] = useState(false);
  const [eventoCarregadoId, setEventoCarregadoId] = useState(0);
  const carregamentoAtual = useRef(0);
  const operacaoAtual = useRef(false);
  const evento = eventos.find(e=>e.id===eventoId);
  const podeEscalar = !!evento && !['Encerrado','Cancelado','Em andamento'].includes(evento.status) && evento.data_inicio.slice(0,10)>dataHoje();
  const podeConfirmar = !!evento && evento.status === 'Encerrado' && evento.data_fim.slice(0,10) <= dataHoje();
  const dadosDoEvento = !!eventoId && eventoId === eventoCarregadoId && !carregandoEvento;
  const presencasPorServo = new Set(presencas.map(p => p.servo_id));
  const escaladosPorServo = new Set(escalas.map(s => s.servo_id));
  const confirmados = escalas.filter(s => presencasPorServo.has(s.servo_id));
  const pendentes = escalas.filter(s => !presencasPorServo.has(s.servo_id));
  const semConfirmacao = podeConfirmar && pendentes.length > 0;
  const candidatosEscala = servos.filter(s => !escaladosPorServo.has(s.id));
  const revisao = conciliacao?.linhas.filter(l => alertasConciliacao(l).length > 0) ?? [];

  const carregar = useCallback(async (id: number, tipo: number | undefined) => {
    // Ignorar respostas antigas: ao trocar de evento, uma consulta anterior
    // pode terminar por último e misturar escalas de eventos diferentes.
    const versao = ++carregamentoAtual.current;
    setEventoCarregadoId(0);
    setEscalas([]); setPresencas([]); setExperiencias([]); setRanking([]);
    setConciliacao(null); setErroConciliacao('');
    setCarregandoEvento(id !== 0);
    if (!id) return;
    try {
      const [es, pr, ex, ra, cc] = await Promise.all([
        req<Escala[]>(`/operacao/escalas?eventoId=${id}`),
        req<Presenca[]>(`/operacao/presencas?eventoId=${id}`),
        req<Experiencia[]>(`/operacao/experiencias?eventoId=${id}`),
        tipo ? req<Ranking[]>(`/experiencias/ranking?tipoEventoId=${tipo}&limite=200`) : Promise.resolve([]),
        req<Conciliacao>(`/operacao/conciliacao?eventoId=${id}`)
          .then(data => ({data, erro: ''}))
          .catch((e:unknown) => ({data: null, erro: e instanceof Error ? e.message : 'Falha na consulta'})),
      ]);
      if (carregamentoAtual.current !== versao) return;
      setEscalas(es); setPresencas(pr); setExperiencias(ex); setRanking(ra);
      setConciliacao(cc.data); setErroConciliacao(cc.erro);
      setEventoCarregadoId(id);
    } finally {
      if (carregamentoAtual.current === versao) setCarregandoEvento(false);
    }
  }, []);
  useEffect(() => {
    Promise.all([req<Evento[]>('/operacao/eventos'),req<Servo[]>('/operacao/servos')])
      .then(([es,ss])=>{setEventos(es);setServos(ss);setEventoId(es[0]?.id??0);})
      .catch((e:Error)=>setErro(e.message));
  }, []);
  useEffect(() => { setErro('');void carregar(eventoId,evento?.tipo_evento_id).catch((e:Error)=>setErro(e.message)); }, [eventoId,evento?.tipo_evento_id,carregar]);
  async function pesquisar(e: FormEvent) {
    e.preventDefault();setErro('');
    try { setServos(await req<Servo[]>(`/operacao/servos?busca=${encodeURIComponent(buscaServo)}`)); }
    catch(e) { setErro(e instanceof Error?e.message:'Erro na busca'); }
  }
  async function executar(operacao: () => Promise<unknown>, sucesso: string) {
    if (operacaoAtual.current || !dadosDoEvento) return;
    operacaoAtual.current = true;
    setOcupado(true);setErro('');setAviso('');
    let operacaoAceita = false;
    try {
      await operacao();
      operacaoAceita = true;
      await carregar(eventoId,evento?.tipo_evento_id);
      setServoEscala('');setServoPresenca('');setCorrecao(null);setAviso(sucesso);
    } catch(e) {
      const detalhe = e instanceof Error ? e.message : 'Erro desconhecido';
      setErro(operacaoAceita
        ? `A API aceitou a operação, mas a conferência posterior falhou (${detalhe}). Atualize a página antes de repetir.`
        : detalhe);
    } finally {operacaoAtual.current = false;setOcupado(false);}
  }
  function salvarEscala(e: FormEvent) {
    e.preventDefault();
    if (escaladosPorServo.has(Number(servoEscala))) {
      setErro('Este servo já consta na escala do evento selecionado.');
      return;
    }
    void executar(()=>req('/operacao/escalas','POST',{eventoId,servoId:Number(servoEscala),equipe}), 'Servo incluído na equipe.');
  }
  function confirmarPresenca(e: FormEvent) {
    e.preventDefault();
    if (!window.confirm(`Confirmar “${situacao}” para o servo selecionado? Correções posteriores exigem justificativa e podem ser bloqueadas pelas regras do banco.`))return;
    if (!escaladosPorServo.has(Number(servoPresenca)) || presencasPorServo.has(Number(servoPresenca))) {
      setErro('Selecione um servo escalado que ainda esteja pendente de confirmação.');
      return;
    }
    void executar(()=>req('/operacao/presencas','POST',{eventoId,servoId:Number(servoPresenca),situacao,observacao}), 'Presença registrada. Se trabalhou, a experiência foi gerada pelo banco.');
  }
  function salvarCorrecao(e: FormEvent) {
    e.preventDefault();
    if (!correcao || !window.confirm('Salvar correção auditada? A mudança não poderá ser desfeita sem nova justificativa.')) return;
    const {id, situacaoAnterior, observacaoAnterior, situacao, observacao, justificativa} = correcao;
    void executar(()=>req(`/operacao/presencas/${id}`,'PATCH',{situacaoAnterior,observacaoAnterior,situacao,observacao,justificativa}), 'Apontamento corrigido e auditado; experiência conferida pelo banco quando aplicável.');
  }
  function removerEscala(id:number) {
    if(!window.confirm('Remover esta escala? A ação é auditada e não é permitida depois do início do evento.'))return;
    void executar(()=>req(`/operacao/escalas/${id}`,'DELETE'), 'Escala removida.');
  }
  return <main className="cf-operacao cf-acesso-conteudo cf-fluxo25">
    {/* CHAMAFE_FLUXO_CLARO_25: operações reais da API agrupadas por evento, sem alterar permissões. */}
    <header className="cf25-cabecalho">
      <h2>Organizar a equipe do evento</h2>
      <p>Escolha o evento e depois o que deseja fazer. As opções ficam todas aqui.</p>
    </header>

    {erro && <div className="cf25-feedback cf25-erro" role="alert"><strong>Atenção:</strong> {erro}</div>}
    {aviso && <div className="cf25-feedback cf25-sucesso" role="status">{aviso}</div>}

    <section className="cf25-bloco" aria-labelledby="cf25-escolher-evento">
      <h3 id="cf25-escolher-evento"><span className="cf25-numero" aria-hidden="true">1</span> Escolha o evento</h3>
      <label className="cf25-campo cf25-evento">Evento
        <select value={eventoId} disabled={ocupado} onChange={e => {
          setEventoId(Number(e.target.value)); setTarefa('ver'); setServoEscala('');
          setServoPresenca(''); setCorrecao(null);
          setErro(''); setAviso('');
        }}>
          {eventos.length === 0 && <option value={0}>Nenhum evento disponível</option>}
          {eventos.map(e => <option key={e.id} value={e.id}>{e.nome} — {dataBR(e.data_inicio)} ({e.status})</option>)}
        </select>
      </label>
      {evento && <div className="cf25-situacao-evento">
        <strong>{evento.nome}</strong>
        <p>{dataBR(evento.data_inicio)} até {dataBR(evento.data_fim)} · {evento.status}</p>
        <p className={podeEscalar ? 'cf25-ok' : 'cf25-alerta'} role="status">
          {podeEscalar
            ? 'As equipes deste evento ainda podem ser alteradas.'
            : 'As equipes estão fechadas após o início do evento.'}
        </p>
      </div>}
      {evento && !dadosDoEvento && <p role="status">Carregando as equipes do evento...</p>}
      {evento && dadosDoEvento && <div className="cf25-marcadores" aria-label="Resumo do evento">
        <span><strong>{escalas.length}</strong> na equipe</span>
        {podeConfirmar && <span><strong>{pendentes.length}</strong> participações sem registro</span>}
      </div>}
    </section>

    {evento && dadosDoEvento && <section className="cf25-bloco" aria-labelledby="cf25-escolher-acao">
      <h3 id="cf25-escolher-acao"><span className="cf25-numero" aria-hidden="true">2</span> O que você quer fazer?</h3>
      <div className="cf25-acoes" role="group" aria-label="Escolha a tarefa">
        <button type="button" className={tarefa === 'ver' ? 'cf25-selecionada' : ''} aria-pressed={tarefa === 'ver'} onClick={() => setTarefa('ver')}>Ver equipe</button>
        <button type="button" className={tarefa === 'adicionar' ? 'cf25-selecionada' : ''} aria-pressed={tarefa === 'adicionar'} onClick={() => setTarefa('adicionar')}>Adicionar servo</button>
        <button type="button" className={tarefa === 'presenca' ? 'cf25-selecionada' : ''} aria-pressed={tarefa === 'presenca'} onClick={() => setTarefa('presenca')}>Registrar participação</button>
      </div>

      {tarefa === 'ver' && <div className="cf25-conteudo">
        <div className="cf25-titulo-lista"><h4>Quem está na equipe ({escalas.length})</h4>
          <button type="button" className="cf25-discreto" disabled={ocupado} onClick={() => void carregar(eventoId, evento?.tipo_evento_id).catch((e: Error) => setErro(e.message))}>Atualizar lista</button>
        </div>
        {escalas.length === 0
          ? <p className="cf25-vazio">Ainda não há servos neste evento. Clique em “Adicionar servo” para começar.</p>
          : <div className="cf25-cartoes">
            {escalas.map(s => {
              return <article className="cf25-cartao" key={s.id}>
                <h5>{s.servo_nome}</h5>
                <p><strong>Equipe:</strong> {s.equipe}</p>
                <p className="cf25-ok">{s.apto ? 'Experiência recente confirmada.' : 'Pode integrar a equipe. Experiência será registrada após confirmação de trabalho.'}</p>
                {podeConfirmar && <p><strong>Participação:</strong> {presencasPorServo.has(s.servo_id)
                  ? presencas.find(p => p.servo_id === s.servo_id)?.situacao ?? 'Registrada'
                  : 'Ainda não registrada'}</p>}
                <button type="button" className="cf25-secundario" disabled={ocupado || !podeEscalar} onClick={() => removerEscala(s.id)}>Retirar da equipe</button>
              </article>;
            })}
          </div>}

      </div>}

      {tarefa === 'adicionar' && <form className="cf25-busca" onSubmit={pesquisar}>
        <label className="cf25-campo">Procurar um servo pelo nome
          <input value={buscaServo} maxLength={100} onChange={e => setBuscaServo(e.target.value)} placeholder="Digite o nome" />
        </label>
        <button type="submit" disabled={ocupado}>Pesquisar</button>
      </form>}

      {tarefa === 'adicionar' && <section className="cf25-conteudo" aria-labelledby="cf25-add">
        <h4 id="cf25-add">Adicionar um servo à equipe</h4>
        <p>Escolha a pessoa e informe a equipe. A experiência anterior não é requisito para iniciar.</p>
        <form className="cf25-formulario" onSubmit={salvarEscala}>
          <label className="cf25-campo">Servo
            <select required value={servoEscala} onChange={e => setServoEscala(e.target.value)}>
              <option value="">Selecione uma pessoa</option>
              {candidatosEscala.map(s => <option key={s.id} value={s.id}>{s.nome} — {s.apto ? 'experiência confirmada' : 'novo ou em retorno'}</option>)}
            </select>
          </label>
          <label className="cf25-campo">Nome da equipe
            <input required maxLength={100} value={equipe} onChange={e => setEquipe(e.target.value)} placeholder="Ex.: Acolhida" />
          </label>
          <button type="submit" disabled={ocupado || !podeEscalar || !servoEscala}>Adicionar à equipe</button>
        </form>
      </section>}

      {tarefa === 'presenca' && <section className="cf25-conteudo" aria-labelledby="cf25-presenca">
        <h4 id="cf25-presenca">Registrar quem trabalhou no evento</h4>
        <p>Esta opção é usada <strong>depois que o evento está encerrado</strong>. Estar escalado não significa que a pessoa trabalhou.</p>
        {podeConfirmar && <p className="cf25-ok">{confirmados.length} participação(ões) registradas. {pendentes.length} ainda sem registro.</p>}
        <form className="cf25-formulario" onSubmit={confirmarPresenca}>
          <label className="cf25-campo">Quem participou?
            <select required value={servoPresenca} onChange={e => setServoPresenca(e.target.value)}>
              <option value="">Selecione a pessoa</option>
              {pendentes.map(s => <option key={s.id} value={s.servo_id}>{s.servo_nome}</option>)}
            </select>
          </label>
          <label className="cf25-campo">O que aconteceu?
            <select value={situacao} onChange={e => setSituacao(e.target.value)}>
              <option>Trabalhou</option><option>Faltou</option><option>Cancelou participação</option>
            </select>
          </label>
          <label className="cf25-campo">Observação (opcional)
            <input value={observacao} maxLength={500} onChange={e => setObservacao(e.target.value)} placeholder="Se necessário" />
          </label>
          <button type="submit" disabled={ocupado || !podeConfirmar || !pendentes.length}>Registrar participação</button>
          {!podeConfirmar && <p className="cf25-alerta">Disponível somente quando o evento estiver encerrado.</p>}
          {podeConfirmar && pendentes.length === 0 && <p className="cf25-ok">Todos os servos escalados já têm participação registrada.</p>}
        </form>
      </section>}
    </section>}

    {evento && dadosDoEvento && <details className="cf25-detalhes">
      <summary>Ver histórico, corrigir participação e consultar relatórios</summary>
      <p>Esta parte reúne as opções de conferência. Você não precisa abrir para montar uma equipe.</p>
      <h3>Participações registradas ({presencas.length})</h3>
      {semConfirmacao && <p className="cf25-alerta">{pendentes.length} servo(s) ainda sem participação registrada. Isso não significa que faltaram.</p>}
      <div className="cf-operacao-tabela"><table><thead><tr><th>Servo</th><th>Resultado</th><th>Observação</th><th>Ação</th></tr></thead><tbody>
        {presencas.map(p => <tr key={p.id}><td>{p.nome_servo}</td><td>{p.situacao}</td><td>{p.observacao || '—'}</td>
          <td><button type="button" className="cf25-secundario" disabled={ocupado || !podeConfirmar} onClick={() => setCorrecao({id:p.id, situacaoAnterior:p.situacao, observacaoAnterior:p.observacao || '', situacao:p.situacao, observacao:p.observacao || '', justificativa:''})}>Corrigir registro</button></td></tr>)}
      </tbody></table></div>
      {correcao && <form className="cf25-formulario cf25-form-corrigir" onSubmit={salvarCorrecao}>
        <h4>Corrigir participação #{correcao.id}</h4>
        <p>Essa alteração será auditada. O banco pode bloquear mudanças de “Trabalhou” para ausência, porque podem afetar experiências já confirmadas.</p>
        <label className="cf25-campo">Situação
          <select value={correcao.situacao} onChange={e => setCorrecao(c => c ? {...c,situacao:e.target.value} : null)}>
            {correcao.situacaoAnterior === 'Trabalhou' ? <option>Trabalhou</option> : <><option>Faltou</option><option>Cancelou participação</option><option>Trabalhou</option></>}
          </select>
        </label>
        <label className="cf25-campo">Observação
          <input maxLength={500} value={correcao.observacao} onChange={e => setCorrecao(c => c ? {...c,observacao:e.target.value} : null)} />
        </label>
        <label className="cf25-campo">Motivo da correção
          <textarea required minLength={10} maxLength={300} value={correcao.justificativa} onChange={e => setCorrecao(c => c ? {...c,justificativa:e.target.value} : null)} />
        </label>
        <div className="cf25-linha"><button type="submit" disabled={ocupado || !podeConfirmar}>Salvar correção</button>
          <button type="button" className="cf25-secundario" disabled={ocupado} onClick={() => setCorrecao(null)}>Cancelar</button></div>
      </form>}

      {evento.status === 'Encerrado' && <section aria-labelledby="cf25-conciliacao">
        <h3 id="cf25-conciliacao">Conferência de experiências</h3>
        <p>Esta consulta não altera registros; divergências precisam de revisão.</p>
        {erroConciliacao && <p className="cf25-alerta">Não foi possível obter a conferência: {erroConciliacao}</p>}
        {conciliacao && <>
          <p><strong>{revisao.length}</strong> pessoas para revisar entre {conciliacao.linhas.length} consultadas.
            {conciliacao.parcial && <strong> Consulta parcial, limitada a {conciliacao.limite} pessoas.</strong>}
          </p>
          {revisao.length > 0 && <div className="cf-operacao-tabela"><table><thead><tr><th>Servo</th><th>Escalas</th><th>Registros</th><th>Trabalhou</th><th>Experiências</th><th>Origens</th><th>Verificar</th></tr></thead><tbody>
            {revisao.map(l => <tr key={l.servo_id}><td>{l.servo_nome}</td><td>{l.escalas}</td><td>{l.apontamentos}</td><td>{l.trabalhou}</td><td>{l.experiencias}</td><td>{l.origens || '—'}</td><td>{alertasConciliacao(l).join('; ')}</td></tr>)}
          </tbody></table></div>}
        </>}
      </section>}
      <h3>Experiências confirmadas ({experiencias.length})</h3>
      <div className="cf-operacao-tabela"><table><thead><tr><th>Servo</th><th>Função</th><th>Origem</th><th>Data</th></tr></thead><tbody>
        {experiencias.map(x => <tr key={x.id}><td>{x.nome_servo}</td><td>{x.funcao}</td><td>{x.origem}</td><td>{dataBR(x.confirmado_em)}</td></tr>)}
      </tbody></table></div>
      <h3>Experiências por tipo de evento: {evento.tipo_evento} ({ranking.length})</h3>
      <div className="cf-operacao-tabela"><table><thead><tr><th>Posição</th><th>Servo</th><th>Experiências</th></tr></thead><tbody>
        {ranking.map(r => <tr key={r.servo_id}><td>{r.posicao}</td><td>{r.nome_servo}</td><td>{r.experiencias}</td></tr>)}
      </tbody></table></div>
    </details>}

    <p className="cf25-rodape">As alterações são registradas no PostgreSQL. As regras de acesso e o histórico do evento continuam protegidos.</p>
  </main>;
}
