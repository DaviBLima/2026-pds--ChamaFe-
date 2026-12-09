import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import './OperacaoEquipes.css';

type Evento = { id: number; nome: string; data_inicio: string; data_fim: string; status: string; tipo_evento: string; tipo_evento_id: number };
type Servo = { id: number; nome: string; apto: boolean; total_experiencias: number };
type Escala = { id: number; servo_id: number; servo_nome: string; equipe: string; apto: boolean };
type Autorizacao = { id: number; servo_id: number; nome_servo: string; mentor_servo_id: number; nome_mentor: string; justificativa: string };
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
  const [autorizacoes, setAutorizacoes] = useState<Autorizacao[]>([]);
  const [presencas, setPresencas] = useState<Presenca[]>([]);
  const [experiencias, setExperiencias] = useState<Experiencia[]>([]);
  const [ranking, setRanking] = useState<Ranking[]>([]);
  const [conciliacao, setConciliacao] = useState<Conciliacao | null>(null);
  const [erroConciliacao, setErroConciliacao] = useState('');
  const [servoEscala, setServoEscala] = useState('');
  const [equipe, setEquipe] = useState('');
  const [aprendiz, setAprendiz] = useState('');
  const [mentor, setMentor] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [servoPresenca, setServoPresenca] = useState('');
  const [situacao, setSituacao] = useState('Trabalhou');
  const [observacao, setObservacao] = useState('');
  const [correcao, setCorrecao] = useState<null | { id:number; situacaoAnterior:string; observacaoAnterior:string; situacao:string; observacao:string; justificativa:string }>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [tarefa, setTarefa] = useState<'ver' | 'adicionar' | 'mentor' | 'presenca'>('ver');
  const [equipeMentoria, setEquipeMentoria] = useState('');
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
    setEscalas([]); setAutorizacoes([]); setPresencas([]); setExperiencias([]); setRanking([]);
    setConciliacao(null); setErroConciliacao('');
    setCarregandoEvento(id !== 0);
    if (!id) return;
    try {
      const [es, au, pr, ex, ra, cc] = await Promise.all([
        req<Escala[]>(`/operacao/escalas?eventoId=${id}`),
        req<Autorizacao[]>(`/operacao/autorizacoes?eventoId=${id}`),
        req<Presenca[]>(`/operacao/presencas?eventoId=${id}`),
        req<Experiencia[]>(`/operacao/experiencias?eventoId=${id}`),
        tipo ? req<Ranking[]>(`/experiencias/ranking?tipoEventoId=${tipo}&limite=200`) : Promise.resolve([]),
        req<Conciliacao>(`/operacao/conciliacao?eventoId=${id}`)
          .then(data => ({data, erro: ''}))
          .catch((e:unknown) => ({data: null, erro: e instanceof Error ? e.message : 'Falha na consulta'})),
      ]);
      if (carregamentoAtual.current !== versao) return;
      setEscalas(es); setAutorizacoes(au); setPresencas(pr); setExperiencias(ex); setRanking(ra);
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
  function removerAutorizacao(id:number) {
    if(!window.confirm('Excluir esta autorização? A escala do aprendiz deve ser removida antes.'))return;
    void executar(()=>req(`/operacao/autorizacoes/${id}`,'DELETE'), 'Autorização removida.');
  }
  async function salvarMentoriaComEscala(e: FormEvent) {
    e.preventDefault();
    if (operacaoAtual.current || ocupado || !dadosDoEvento || !podeEscalar) return;
    const aprendizId = Number(aprendiz);
    const mentorId = Number(mentor);
    const pessoa = servos.find(s => s.id === aprendizId);
    const mentorNaEquipe = escalas.some(s => s.servo_id === mentorId && s.apto);
    if (!pessoa || pessoa.apto || !aprendizId || !mentorNaEquipe || !equipeMentoria.trim()) {
      setErro('Escolha um aprendiz que precise de mentor, um mentor apto já escalado e a equipe.');
      return;
    }
    if (escaladosPorServo.has(aprendizId)) {
      setErro('Este servo já está na equipe do evento. Confira a lista antes de repetir.');
      setTarefa('ver');
      return;
    }
    const existente = autorizacoes.find(a => a.servo_id === aprendizId);
    if (existente && existente.mentor_servo_id !== mentorId) {
      setErro(`Já existe uma mentoria com ${existente.nome_mentor}. Para trocar, cancele a mentoria anterior na opção “Ver equipe”.`);
      return;
    }
    if (!existente && justificativa.trim().length < 10) {
      setErro('Explique o motivo da autorização com pelo menos 10 caracteres.');
      return;
    }
    operacaoAtual.current = true;
    setOcupado(true); setErro(''); setAviso('');
    let autorizacaoCriada = false;
    let escalaCriada = false;
    try {
      if (!existente) {
        await req('/operacao/autorizacoes', 'POST', {
          eventoId, servoId: aprendizId, mentorServoId: mentorId,
          justificativa: justificativa.trim(),
        });
        autorizacaoCriada = true;
      }
      await req('/operacao/escalas', 'POST', {
        eventoId, servoId: aprendizId, equipe: equipeMentoria.trim(),
      });
      escalaCriada = true;
      await carregar(eventoId, evento?.tipo_evento_id);
      setAviso(`${pessoa.nome} foi incluído na equipe com o mentor selecionado. A reciclagem não é alterada por esta autorização.`);
      setAprendiz(''); setMentor(''); setJustificativa(''); setEquipeMentoria(''); setTarefa('ver');
    } catch (ex) {
      const motivo = ex instanceof Error ? ex.message : 'Erro desconhecido';
      if (escalaCriada) setErro(`A inclusão foi aceita, mas não foi possível atualizar a lista: ${motivo}. Atualize antes de tentar novamente.`);
      else if (autorizacaoCriada) setErro(`A mentoria de ${pessoa.nome} foi salva, mas a inclusão na equipe falhou: ${motivo}. A autorização permanece. Depois de atualizar a lista, use “Adicionar servo” para completar a escala sem criar outra mentoria.`);
      else setErro(`Não foi possível incluir ${pessoa.nome}: ${motivo}`);
      try { await carregar(eventoId, evento?.tipo_evento_id); }
      catch { /* A mensagem anterior já informa a situação. Não repetir uma gravação. */ }
    } finally {
      operacaoAtual.current = false;
      setOcupado(false);
    }
  }

  async function cancelarMentoriaCompleta(a: Autorizacao) {
    if (operacaoAtual.current || ocupado || !dadosDoEvento || !podeEscalar) return;
    const escalasAprendiz = escalas.filter(s => s.servo_id === a.servo_id);
    const pergunta = `Cancelar a mentoria de ${a.nome_servo} com ${a.nome_mentor}? `
      + `O aprendiz também será retirado de ${escalasAprendiz.length} escala(s) deste evento. `
      + 'Essa operação não apaga experiências já registradas. Deseja continuar?';
    if (!window.confirm(pergunta)) return;
    operacaoAtual.current = true;
    setOcupado(true); setErro(''); setAviso('');
    let retiradas = 0;
    let mentoriaExcluida = false;
    try {
      for (const s of escalasAprendiz) {
        await req(`/operacao/escalas/${s.id}`, 'DELETE');
        retiradas += 1;
      }
      await req(`/operacao/autorizacoes/${a.id}`, 'DELETE');
      mentoriaExcluida = true;
      await carregar(eventoId, evento?.tipo_evento_id);
      setAviso(`Mentoria de ${a.nome_servo} cancelada. O aprendiz foi retirado da equipe.`);
    } catch (ex) {
      const motivo = ex instanceof Error ? ex.message : 'Erro desconhecido';
      setErro(mentoriaExcluida
        ? `A mentoria foi excluída, mas a lista não atualizou: ${motivo}. Atualize a página antes de repetir.`
        : retiradas > 0
          ? `O aprendiz foi retirado de ${retiradas} escala(s), mas a mentoria ainda pode estar cadastrada: ${motivo}. Confira a lista antes de continuar.`
          : `Não foi possível cancelar a mentoria: ${motivo}`);
      try { await carregar(eventoId, evento?.tipo_evento_id); }
      catch { /* Sem repetição de operações de escrita. */ }
    } finally {
      operacaoAtual.current = false;
      setOcupado(false);
    }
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
          setAprendiz(''); setMentor(''); setServoPresenca(''); setCorrecao(null);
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
        <span hidden><strong>{autorizacoes.length}</strong> com mentoria cadastrada</span>
        {podeConfirmar && <span><strong>{pendentes.length}</strong> participações sem registro</span>}
      </div>}
    </section>

    {evento && dadosDoEvento && <section className="cf25-bloco" aria-labelledby="cf25-escolher-acao">
      <h3 id="cf25-escolher-acao"><span className="cf25-numero" aria-hidden="true">2</span> O que você quer fazer?</h3>
      <div className="cf25-acoes" role="group" aria-label="Escolha a tarefa">
        <button type="button" className={tarefa === 'ver' ? 'cf25-selecionada' : ''} aria-pressed={tarefa === 'ver'} onClick={() => setTarefa('ver')}>Ver equipe</button>
        <button type="button" className={tarefa === 'adicionar' ? 'cf25-selecionada' : ''} aria-pressed={tarefa === 'adicionar'} onClick={() => setTarefa('adicionar')}>Adicionar servo</button>
        <button type="button" className={tarefa === 'mentor' ? 'cf25-selecionada' : ''} aria-pressed={tarefa === 'mentor'} onClick={() => setTarefa('mentor')} hidden tabIndex={-1} aria-hidden="true">Adicionar com mentor</button>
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
              const autorizacao = autorizacoes.find(a => a.servo_id === s.servo_id);
              const mentorEscalado = !!autorizacao && escalas.some(m => m.servo_id === autorizacao.mentor_servo_id && m.apto);
              return <article className="cf25-cartao" key={s.id}>
                <h5>{s.servo_nome}</h5>
                <p><strong>Equipe:</strong> {s.equipe}</p>
                <p className={s.apto || mentorEscalado ? 'cf25-ok' : 'cf25-alerta'}>
                  {s.apto ? 'Apto conforme critérios atuais.' : 'Não apto: confirme a regularização com a coordenação.'}
                </p>
                {podeConfirmar && <p><strong>Participação:</strong> {presencasPorServo.has(s.servo_id)
                  ? presencas.find(p => p.servo_id === s.servo_id)?.situacao ?? 'Registrada'
                  : 'Ainda não registrada'}</p>}
                <button type="button" className="cf25-secundario" disabled={ocupado || !podeEscalar} onClick={() => removerEscala(s.id)}>Retirar da equipe</button>
              </article>;
            })}
          </div>}
        <div hidden aria-hidden="true"><h4>Acompanhamento com mentor ({autorizacoes.length})</h4>
        <p>Para cancelar, basta clicar na mentoria abaixo. Se o aprendiz estiver escalado, o sistema também o retirará da equipe após sua confirmação.</p>
        {autorizacoes.length === 0
          ? <p className="cf25-vazio">Nenhuma mentoria cadastrada neste evento.</p>
          : <div className="cf25-cartoes">
            {autorizacoes.map(a => {
              const escalasAprendiz = escalas.filter(s => s.servo_id === a.servo_id);
              const mentorEscalado = escalas.some(s => s.servo_id === a.mentor_servo_id && s.apto);
              return <article className="cf25-cartao" key={a.id}>
                <h5>{a.nome_servo}</h5>
                <p><strong>Mentor:</strong> {a.nome_mentor}</p>
                <p className={mentorEscalado ? 'cf25-ok' : 'cf25-alerta'}>{mentorEscalado ? 'Mentor apto e na equipe.' : 'Verifique a escala do mentor.'}</p>
                <p>{escalasAprendiz.length ? 'O aprendiz também está na equipe.' : 'A mentoria foi registrada, mas o aprendiz ainda não foi incluído na equipe.'}</p>
                <button type="button" className="cf25-perigo" disabled={ocupado || !podeEscalar} onClick={() => {
                  if (escalasAprendiz.length) void cancelarMentoriaCompleta(a);
                  else removerAutorizacao(a.id);
                }}>Cancelar mentoria{escalasAprendiz.length ? ' e retirar da equipe' : ''}</button>
              </article>;
            })}
          </div>}</div>
      </div>}

      {(tarefa === 'adicionar' || tarefa === 'mentor') && <form className="cf25-busca" onSubmit={pesquisar}>
        <label className="cf25-campo">Procurar um servo pelo nome
          <input value={buscaServo} maxLength={100} onChange={e => setBuscaServo(e.target.value)} placeholder="Digite o nome" />
        </label>
        <button type="submit" disabled={ocupado}>Pesquisar</button>
      </form>}

      {tarefa === 'adicionar' && <section className="cf25-conteudo" aria-labelledby="cf25-add">
        <h4 id="cf25-add">Adicionar um servo à equipe</h4>
        <p>Escolha a pessoa e informe a equipe. A aptidão deve ser conferida antes de escalar.</p>
        <form className="cf25-formulario" onSubmit={salvarEscala}>
          <label className="cf25-campo">Servo
            <select required value={servoEscala} onChange={e => setServoEscala(e.target.value)}>
              <option value="">Selecione uma pessoa</option>
              {candidatosEscala.map(s => <option key={s.id} value={s.id}>{s.nome} — {s.apto ? 'apto' : autorizacoes.some(a => a.servo_id === s.id) ? 'mentoria cadastrada' : 'precisa de mentor'}</option>)}
            </select>
          </label>
          {servoEscala && servos.find(s => s.id === Number(servoEscala))?.apto === false && (
            autorizacoes.some(a => a.servo_id === Number(servoEscala))
              ? <p className="cf25-ok">Esta pessoa já possui mentoria cadastrada. Confira se o mentor está na equipe antes de continuar.</p>
              : <p className="cf25-alerta">Esta pessoa precisa de acompanhamento. <button type="button" className="cf25-link" onClick={() => { setAprendiz(servoEscala); setTarefa('mentor'); }} hidden tabIndex={-1} aria-hidden="true">Escolher mentor agora</button></p>
          )}
          <label className="cf25-campo">Nome da equipe
            <input required maxLength={100} value={equipe} onChange={e => setEquipe(e.target.value)} placeholder="Ex.: Acolhida" />
          </label>
          <button type="submit" disabled={ocupado || !podeEscalar || !servoEscala || (servos.find(s=>s.id===Number(servoEscala))?.apto === false && !autorizacoes.some(a => a.servo_id === Number(servoEscala) && escalas.some(m => m.servo_id === a.mentor_servo_id && m.apto)))}>Adicionar à equipe</button>
        </form>
      </section>}

      {false && tarefa === 'mentor' && <section className="cf25-conteudo" aria-labelledby="cf25-mentor">
        <h4 id="cf25-mentor">Adicionar um servo acompanhado por mentor</h4>
        <p>Escolha o aprendiz, o mentor que já está na equipe e o nome da equipe. Tudo em um só formulário.</p>
        {escalas.filter(s => s.apto).length === 0 && <p className="cf25-alerta">Ainda não há um mentor apto na equipe. <button type="button" className="cf25-link" onClick={() => setTarefa('adicionar')}>Adicionar primeiro um mentor</button></p>}
        <form className="cf25-formulario" onSubmit={salvarMentoriaComEscala}>
          <label className="cf25-campo">Quem precisa de acompanhamento?
            <select required value={aprendiz} onChange={e => {setAprendiz(e.target.value); setMentor('');}}>
              <option value="">Selecione o aprendiz</option>
              {candidatosEscala.filter(s => !s.apto).map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </label>
          <label className="cf25-campo">Quem vai acompanhar? (mentor já escalado)
            <select required value={mentor} onChange={e => setMentor(e.target.value)}>
              <option value="">Selecione o mentor</option>
              {escalas.filter(s => s.apto).map(s => <option key={s.id} value={s.servo_id}>{s.servo_nome}</option>)}
            </select>
          </label>
          {aprendiz && autorizacoes.some(a => a.servo_id === Number(aprendiz)) &&
            <p className="cf25-alerta">Já existe uma mentoria para este servo. Escolha o mesmo mentor já autorizado ou cancele a mentoria atual na opção “Ver equipe”.</p>}
          <label className="cf25-campo">Em qual equipe o aprendiz vai trabalhar?
            <input required maxLength={100} value={equipeMentoria} onChange={e => setEquipeMentoria(e.target.value)} placeholder="Ex.: Cozinha" />
          </label>
          <label className="cf25-campo">Por que precisa de mentoria? (mínimo 10 caracteres)
            <textarea required minLength={10} maxLength={500} value={justificativa} onChange={e => setJustificativa(e.target.value)} placeholder="Explique por que o acompanhamento foi autorizado" />
          </label>
          <button type="submit" disabled={ocupado || !podeEscalar || !aprendiz || !mentor || !equipeMentoria.trim()}>Autorizar e adicionar à equipe</button>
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
