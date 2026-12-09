import { useCallback, useEffect, useState, type FormEvent } from 'react';
import './CadastrosBanco.css';

type Pessoa = { id: number; nome: string; email: string | null; telefone: string | null; data_nascimento: string | null; servo_id: number | null };
type Evento = { id: number; nome: string; tipo_evento_id: number; tipo_evento: string; data_inicio: string; data_fim: string; status: string; limite_participantes: number };
type Servo = { id: number; pessoa_id: number; nome: string; email: string | null; apto: boolean; total_experiencias: number };
type Categoria = { id: number; nome: string; ativo: boolean };
type Auditoria = { id: string; usuario_email: string; entidade: string; entidade_id: number; acao: string; realizado_em: string };
type Aba = 'pessoas' | 'eventos' | 'servos' | 'auditoria';
const URL_API = '/api';
const SITUACOES = ['Planejamento', 'Inscrições abertas', 'Em andamento', 'Encerrado', 'Cancelado'];

async function chamar<T>(rota: string, metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET', dados?: unknown): Promise<T> {
  const resp = await fetch(URL_API + rota, {
    method: metodo, credentials: 'include',
    headers: metodo === 'GET' ? undefined : { 'Content-Type': 'application/json', 'X-ChamaFe-Request': '1' },
    body: dados === undefined ? undefined : JSON.stringify(dados),
  });
  const json: unknown = await resp.json().catch(() => null);
  if (!resp.ok) {
    const mensagem = json && typeof json === 'object' && 'message' in json ? (json as { message: string | string[] }).message : `Erro HTTP ${resp.status}`;
    throw new Error(Array.isArray(mensagem) ? mensagem.join('; ') : String(mensagem));
  }
  return json as T;
}
function hojeBrasilia(): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const valor = (tipo: string) => partes.find(p => p.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}
function inscricaoExpirada(status: string, inicio: string): boolean {
  return status === 'Inscrições abertas' && Boolean(inicio) && inicio.slice(0, 10) < hojeBrasilia();
}
function dia(valor: string | null | undefined): string { return valor ? valor.slice(0, 10) : ''; }
function dataBR(valor: string | null | undefined): string { return valor ? dia(valor).split('-').reverse().join('/') : '—'; }
function vazioPessoa() { return { nome: '', email: '', telefone: '', cpf: '', dataNascimento: '' }; }
function vazioEvento() { return { nome: '', tipoEventoId: '', dataInicio: '', dataFim: '', status: 'Planejamento', limiteParticipantes: '0' }; }

export default function CadastrosBanco({ abaInicial = 'pessoas' }: { abaInicial?: Aba }) {
  const [aba, setAba] = useState<Aba>(abaInicial);
  // O menu lateral altera a rota: sincronizar a aba sem depender de remount.
  useEffect(() => { setAba(abaInicial); }, [abaInicial]);
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [servos, setServos] = useState<Servo[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [auditoria, setAuditoria] = useState<Auditoria[]>([]);
  const [pesquisa, setPesquisa] = useState('');
  const [pessoaForm, setPessoaForm] = useState(vazioPessoa);
  const [pessoaEditando, setPessoaEditando] = useState<number | null>(null);
  const [eventoForm, setEventoForm] = useState(vazioEvento);
  const [eventoEditando, setEventoEditando] = useState<number | null>(null);
  const [pessoaServo, setPessoaServo] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(true);

  const atualizar = useCallback(async () => {
    const [ps, ev, ss, cs] = await Promise.all([
      chamar<Pessoa[]>('/cadastro/pessoas?limite=200'), chamar<Evento[]>('/cadastro/eventos?limite=200'),
      chamar<Servo[]>('/cadastro/servos?limite=200'), chamar<Categoria[]>('/tipos-evento'),
    ]);
    setPessoas(ps); setEventos(ev); setServos(ss); setCategorias(cs);
    // A auditoria é auxiliar; falha nessa rota não deve impedir cadastros.
    try { setAuditoria(await chamar<Auditoria[]>('/cadastro/auditoria?limite=50')); }
    catch { setAuditoria([]); }
  }, []);
  useEffect(() => { atualizar().catch((e: Error) => setErro(e.message)).finally(() => setCarregando(false)); }, [atualizar]);

  async function operar(acao: () => Promise<unknown>, sucesso: string) {
    setErro(''); setAviso(''); setSalvando(true);
    try { await acao(); await atualizar(); setAviso(sucesso); return true; }
    catch (e) { setErro(e instanceof Error ? e.message : 'Erro inesperado'); return false; }
    finally { setSalvando(false); }
  }
  async function salvarPessoa(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload = {
      nome: pessoaForm.nome, email: pessoaForm.email || null, telefone: pessoaForm.telefone || null,
      // Em edição, CPF em branco não apaga o documento anterior.
      ...(pessoaEditando === null || pessoaForm.cpf ? { cpf: pessoaForm.cpf || null } : {}),
      dataNascimento: pessoaForm.dataNascimento || null,
    };
    const ok = await operar(() => pessoaEditando === null
      ? chamar('/cadastro/pessoas', 'POST', payload)
      : chamar(`/cadastro/pessoas/${pessoaEditando}`, 'PATCH', payload),
    pessoaEditando === null ? 'Pessoa cadastrada no PostgreSQL.' : 'Cadastro da pessoa atualizado.');
    if (ok) { setPessoaEditando(null); setPessoaForm(vazioPessoa()); }
  }
  function editarPessoa(p: Pessoa) {
    setAba('pessoas'); setPessoaEditando(p.id); setPessoaForm({ nome: p.nome, email: p.email ?? '', telefone: p.telefone ?? '', cpf: '', dataNascimento: dia(p.data_nascimento) });
    setErro(''); setAviso('CPF existente preservado enquanto o campo estiver vazio.');
  }
  async function salvarEvento(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inscricaoExpirada(eventoForm.status, eventoForm.dataInicio)) {
      setAviso('');
      setErro('Não é possível abrir inscrições para um evento cuja data já passou. Atualize a data inicial ou selecione outra situação.');
      return;
    }
    const payload = {
      nome: eventoForm.nome, tipoEventoId: Number(eventoForm.tipoEventoId), dataInicio: eventoForm.dataInicio,
      dataFim: eventoForm.dataFim, status: eventoForm.status, limiteParticipantes: Number(eventoForm.limiteParticipantes),
    };
    const ok = await operar(() => eventoEditando === null
      ? chamar('/cadastro/eventos', 'POST', payload)
      : chamar(`/cadastro/eventos/${eventoEditando}`, 'PATCH', payload),
    eventoEditando === null ? 'Evento cadastrado no PostgreSQL.' : 'Evento atualizado no PostgreSQL.');
    if (ok) { setEventoEditando(null); setEventoForm(vazioEvento()); }
  }
  function editarEvento(v: Evento) {
    setAba('eventos'); setEventoEditando(v.id); setEventoForm({ nome: v.nome, tipoEventoId: String(v.tipo_evento_id), dataInicio: dia(v.data_inicio), dataFim: dia(v.data_fim), status: v.status, limiteParticipantes: String(v.limite_participantes) });
    setErro(''); setAviso('');
  }
  async function remover(entidade: 'pessoas' | 'eventos' | 'servos', id: number, nome: string) {
    if (!window.confirm(`Excluir ${nome} (#${id})? O banco recusará a exclusão se houver vínculos.`)) return;
    await operar(() => chamar(`/cadastro/${entidade}/${id}`, 'DELETE'), 'Registro excluído.');
  }
  const pessoasFiltradas = pessoas.filter(p => `${p.nome} ${p.email ?? ''}`.toLocaleLowerCase('pt-BR').includes(pesquisa.toLocaleLowerCase('pt-BR')));
  return <main className="cf-acesso-conteudo cf-cadastro">
    <h2>Cadastros no PostgreSQL</h2>
    <p>Área administrativa real: as alterações são registradas no banco e auditadas. Os módulos antigos do site ainda estão em migração.</p>
    <nav className="cf-cadastro-abas" aria-label="Cadastros">
      {(['pessoas','eventos','servos','auditoria'] as Aba[]).map(a =>
        <button key={a} type="button" className={aba===a ? 'cf-cadastro-ativa' : ''} aria-current={aba === a ? 'page' : undefined} onClick={() => { setAba(a); setErro(''); setAviso(''); }}>
          {a === 'pessoas' ? 'Pessoas' : a === 'eventos' ? 'Eventos' : a === 'servos' ? 'Servos' : 'Auditoria'}
        </button>)}
    </nav>
    {carregando && <p>Consultando banco...</p>}
    {erro && <p className="cf-acesso-erro" role="alert">{erro}</p>}
    {aviso && <p className="cf-acesso-aviso" role="status">{aviso}</p>}
    {aba === 'pessoas' && <>
      <form className="cf-acesso-cartao cf-cadastro-form" onSubmit={(e) => void salvarPessoa(e)}>
        <h3>{pessoaEditando === null ? 'Nova pessoa' : `Editar pessoa #${pessoaEditando}`}</h3>
        <div className="cf-cadastro-campos">
          <label>Nome completo<input required minLength={2} maxLength={160} value={pessoaForm.nome} onChange={e => setPessoaForm(s => ({ ...s, nome: e.target.value }))} /></label>
          <label>E-mail<input type="email" maxLength={254} value={pessoaForm.email} onChange={e => setPessoaForm(s => ({ ...s, email: e.target.value }))} /></label>
          <label>Telefone<input maxLength={30} value={pessoaForm.telefone} onChange={e => setPessoaForm(s => ({ ...s, telefone: e.target.value }))} /></label>
          <label>CPF (opcional, só dados fictícios)<input inputMode="numeric" placeholder="11 dígitos" value={pessoaForm.cpf} onChange={e => setPessoaForm(s => ({ ...s, cpf: e.target.value }))} /></label>
          <label>Data de nascimento<input type="date" value={pessoaForm.dataNascimento} onChange={e => setPessoaForm(s => ({ ...s, dataNascimento: e.target.value }))} /></label>
        </div>
        <div className="cf-cadastro-acoes"><button disabled={salvando} type="submit">{pessoaEditando === null ? 'Cadastrar pessoa' : 'Salvar alterações'}</button>
          {pessoaEditando !== null && <button type="button" className="cf-cadastro-secundario" onClick={() => { setPessoaEditando(null); setPessoaForm(vazioPessoa()); }}>Cancelar edição</button>}</div>
      </form>
      <h3>Pessoas cadastradas ({pessoasFiltradas.length})</h3>
      <label className="cf-cadastro-pesquisa">Buscar na página<input type="search" value={pesquisa} onChange={e => setPesquisa(e.target.value)} placeholder="Nome ou e-mail" /></label>
      <div className="cf-acesso-tabela"><table><thead><tr><th>Nome</th><th>Contato</th><th>Nascimento</th><th>Servo?</th><th>Ações</th></tr></thead><tbody>
        {pessoasFiltradas.map(p => <tr key={p.id}><td>{p.nome} <small>#{p.id}</small></td><td>{p.email || p.telefone || '—'}</td><td>{dataBR(p.data_nascimento)}</td><td>{p.servo_id ? 'Sim' : 'Não'}</td><td><div className="cf-cadastro-acoes"><button type="button" className="cf-cadastro-secundario" onClick={() => editarPessoa(p)}>Editar</button><button type="button" className="cf-cadastro-perigo" disabled={salvando} onClick={() => void remover('pessoas',p.id,p.nome)}>Excluir</button></div></td></tr>)}
      </tbody></table></div>
    </>}
    {aba === 'eventos' && <>
      <form className="cf-acesso-cartao cf-cadastro-form" onSubmit={(e) => void salvarEvento(e)}>
        <h3>{eventoEditando === null ? 'Novo evento' : `Editar evento #${eventoEditando}`}</h3>
        <div className="cf-cadastro-campos">
          <label>Nome<input required minLength={2} maxLength={180} value={eventoForm.nome} onChange={e => setEventoForm(s => ({ ...s, nome: e.target.value }))} /></label>
          <label>Categoria<select required value={eventoForm.tipoEventoId} onChange={e => setEventoForm(s => ({ ...s, tipoEventoId: e.target.value }))}><option value="">Selecione</option>{categorias.filter(c => c.ativo || String(c.id)===eventoForm.tipoEventoId).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label>Data inicial<input type="date" required value={eventoForm.dataInicio} onChange={e => setEventoForm(s => ({ ...s, dataInicio: e.target.value }))}/></label>
          <label>Data final<input type="date" required value={eventoForm.dataFim} onChange={e => setEventoForm(s => ({ ...s, dataFim: e.target.value }))}/></label>
          <label>Situação<select value={eventoForm.status} onChange={e => setEventoForm(s => ({ ...s, status: e.target.value }))}>{SITUACOES.map(s => <option key={s} value={s}>{s}</option>)}</select></label>
          <label>Limite de participantes<input type="number" min={0} max={1000000} required value={eventoForm.limiteParticipantes} onChange={e => setEventoForm(s => ({ ...s, limiteParticipantes: e.target.value }))}/></label>
        </div>
        {inscricaoExpirada(eventoForm.status, eventoForm.dataInicio) &&
          <p className="cf-acesso-erro" role="alert">A data inicial já passou. Escolha uma data a partir de hoje ou altere a situação. Enquanto isso, a inscrição da Pessoa permanece bloqueada.</p>}
        <div className="cf-cadastro-acoes"><button type="submit" disabled={salvando || inscricaoExpirada(eventoForm.status, eventoForm.dataInicio)}>{eventoEditando === null ? 'Cadastrar evento' : 'Salvar alterações'}</button>
          {eventoEditando !== null && <button type="button" className="cf-cadastro-secundario" onClick={() => { setEventoEditando(null); setEventoForm(vazioEvento()); }}>Cancelar edição</button>}</div>
      </form>
      <h3>Eventos ({eventos.length})</h3>
      {eventos.some(ev => inscricaoExpirada(ev.status, ev.data_inicio)) &&
        <p className="cf-acesso-erro" role="alert">Há eventos com data passada ainda cadastrados como “Inscrições abertas”. Eles não aceitam inscrições. Edite a data ou atualize a situação; nenhuma alteração será feita automaticamente.</p>}
      <div className="cf-acesso-tabela"><table><thead><tr><th>Evento</th><th>Categoria</th><th>Período</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
        {eventos.map(ev => <tr key={ev.id}><td>{ev.nome} <small>#{ev.id}</small></td><td>{ev.tipo_evento}</td><td>{dataBR(ev.data_inicio)} a {dataBR(ev.data_fim)}</td><td>{ev.status}{inscricaoExpirada(ev.status, ev.data_inicio) &&
          <p className="cf-acesso-erro">Inscrições encerradas pela data — revisar situação</p>}</td><td><div className="cf-cadastro-acoes"><button type="button" className="cf-cadastro-secundario" onClick={() => editarEvento(ev)}>Editar</button><button type="button" className="cf-cadastro-perigo" disabled={salvando} onClick={() => void remover('eventos',ev.id,ev.nome)}>Excluir</button></div></td></tr>)}
      </tbody></table></div>
    </>}
    {aba === 'servos' && <>
      <form className="cf-acesso-cartao cf-cadastro-form" onSubmit={e => { e.preventDefault(); void (async () => {
        const ok = await operar(() => chamar('/cadastro/servos','POST',{pessoaId:Number(pessoaServo)}), 'Pessoa vinculada como servo.');
        if (ok) setPessoaServo('');
      })(); }}>
        <h3>Cadastrar servo</h3><p>O servo é uma pessoa cadastrada; não crie um segundo cadastro.</p>
        <label>Selecionar pessoa<select required value={pessoaServo} onChange={e => setPessoaServo(e.target.value)}><option value="">Selecione uma pessoa</option>
          {pessoas.filter(p => !p.servo_id).map(p => <option key={p.id} value={p.id}>{p.nome} (#{p.id})</option>)}
        </select></label><div><button disabled={salvando} type="submit">Vincular como servo</button></div>
      </form>
      <h3>Servos ({servos.length})</h3>
      <div className="cf-acesso-tabela"><table><thead><tr><th>Nome</th><th>Aptidão</th><th>Experiências</th><th>Ações</th></tr></thead><tbody>
        {servos.map(s => <tr key={s.id}><td>{s.nome} <small>#{s.id}</small></td><td>{s.apto ? 'Apto' : 'Sem experiência recente'}</td><td>{s.total_experiencias}</td><td><button type="button" className="cf-cadastro-perigo" disabled={salvando} onClick={() => void remover('servos',s.id,s.nome)}>Desvincular</button></td></tr>)}
      </tbody></table></div>
    </>}
    {aba === 'auditoria' && <>
      <h3>Últimas 50 operações</h3><p>O histórico registra quem fez a alteração, quando e sobre qual registro, sem armazenar CPF ou senhas.</p>
      <div className="cf-acesso-tabela"><table><thead><tr><th>Data</th><th>Operação</th><th>Registro</th><th>Responsável</th></tr></thead><tbody>
        {auditoria.map(a => <tr key={a.id}><td>{new Date(a.realizado_em).toLocaleString('pt-BR')}</td><td>{a.acao}</td><td>{a.entidade} #{a.entidade_id}</td><td>{a.usuario_email}</td></tr>)}
      </tbody></table></div>
    </>}
    <div className="cf-cadastro-rodape"><button type="button" disabled={salvando} onClick={() => void operar(atualizar, 'Dados atualizados.')}>Atualizar dados</button>
      <p>Exclusões com vínculos são bloqueadas pelo banco. Não use dados pessoais reais nesta fase de desenvolvimento.</p></div>
  </main>;
}
