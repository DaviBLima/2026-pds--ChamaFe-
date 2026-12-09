import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import './PortalAcesso.css';
import CadastroPublico from './CadastroPublico';
import Sidebar, { type SecaoMenu } from './Sidebar';
import { useLocation, useNavigate } from 'react-router';
import CadastrosBanco from './CadastrosBanco';
import OperacaoEquipes from './OperacaoEquipes';
import GestaoComplementar from './GestaoComplementar';
import PortalPessoa from './PortalPessoa';
import TrocarSenha from './TrocarSenha';
import CoordenacoesAreas from './CoordenacoesAreas';

type Papel = 'ADMIN_GERAL' | 'COORDENADOR' | 'PESSOA';
type Usuario = { id: number; email: string; papel: Papel; pessoaId: number | null; eventosCoordenados: number[] };
type Evento = { id: number; nome: string; tipo_evento: string; data_inicio: string; status: string };
type Conta = { id: number; email: string; papel: Papel; pessoaId: number | null; pessoaNome: string | null; ativo: boolean };
type PessoaResumo = { id: number; nome: string };
type Escala = { id: number; evento_id: number; evento_nome: string; servo_nome: string; equipe: string };

// Em desenvolvimento, abrir o frontend em http://127.0.0.1:5173
// para usar cookies SameSite=Strict com a API local.
const API = '/api';

async function requisicao<T>(rota: string, corpo?: object): Promise<T> {
  const resposta = await fetch(`${API}${rota}`, {
    method: corpo ? 'POST' : 'GET',
    credentials: 'include',
    headers: corpo ? { 'Content-Type': 'application/json', 'X-ChamaFe-Request': '1' } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  let json: unknown;
  try { json = await resposta.json(); } catch { json = null; }
  if (!resposta.ok) {
    const msg = json && typeof json === 'object' && 'message' in json ? (json as { message: string }).message : `Erro HTTP ${resposta.status}`;
    const erro = new Error(Array.isArray(msg) ? msg.join(' ') : String(msg)) as Error & { statusHttp: number };
    erro.statusHttp = resposta.status;
    throw erro;
  }
  return json as T;
}

function AreaCoordenador({ usuario }: { usuario: Usuario }) {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [escalas, setEscalas] = useState<Escala[]>([]);
  const [erro, setErro] = useState('');
  useEffect(() => {
    Promise.all([
      requisicao<Evento[]>('/eventos'),
      requisicao<Escala[]>('/equipes/escalas'),
    ]).then(([ev, es]) => { setEventos(ev); setEscalas(es); }).catch((e: Error) => setErro(e.message));
  }, []);
  return <section className="cf-acesso-conteudo">
    <h2>Painel do coordenador</h2>
    <p>Você visualiza exclusivamente os eventos atribuídos à sua conta pela administração geral.</p>
    {erro && <p role="alert" className="cf-acesso-erro">{erro}</p>}
    {usuario.eventosCoordenados.length === 0 && <p className="cf-acesso-aviso">Nenhum evento atribuído. Peça autorização a um Administrador Geral.</p>}
    <h3>Eventos sob sua coordenação ({eventos.length})</h3>
    <div className="cf-acesso-tabela"><table><thead><tr><th>Evento</th><th>Tipo</th><th>Situação</th></tr></thead><tbody>
      {eventos.map((ev) => <tr key={ev.id}><td>{ev.nome}</td><td>{ev.tipo_evento}</td><td>{ev.status}</td></tr>)}
    </tbody></table></div>
    <h3>Escalas dos seus eventos ({escalas.length})</h3>
    <div className="cf-acesso-tabela"><table><thead><tr><th>Evento</th><th>Servo</th><th>Equipe</th></tr></thead><tbody>
      {escalas.map((e) => <tr key={e.id}><td>{e.evento_nome}</td><td>{e.servo_nome}</td><td>{e.equipe}</td></tr>)}
    </tbody></table></div>
    <p className="cf-acesso-observacao">Consulta nesta primeira fase. A edição das escalas será migrada para a API com verificação de permissões.</p>
  </section>;
}

function AreaPessoa({ secao }: { secao: SecaoMenu }) { return <PortalPessoa secao={secao} />; }

function GerenciarAcessos({ usuarioAtualId }: { usuarioAtualId: number }) {
  // Fase 9: a tabela de contas é independente das consultas auxiliares.
  // Uma resposta de criação NÃO implica confirmação até o GET de leitura posterior.
  type Coordenacao = { usuarioId: number; eventoId: number; email: string; evento: string };
  const [contas, setContas] = useState<Conta[]>([]);
  const [papeisPendentes, setPapeisPendentes] = useState<Record<number, Papel>>({});
  const [pessoas, setPessoas] = useState<PessoaResumo[]>([]);
  const [eventos, setEventos] = useState<Evento[]>([]);
  type AuditoriaAcesso = { id: string; operacao: string; usuarioId: number; email: string; eventoId: number | null; realizadoEm: string; realizadoPor: string; papelAnterior: Papel | null; papelNovo: Papel | null };
  const [coordenacoes, setCoordenacoes] = useState<Coordenacao[]>([]);
  const [auditoria, setAuditoria] = useState<AuditoriaAcesso[]>([]);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [papel, setPapel] = useState<Papel>('COORDENADOR');
  const [pessoaId, setPessoaId] = useState('');
  const [usuarioCoord, setUsuarioCoord] = useState('');
  const [eventoCoord, setEventoCoord] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [carregando, setCarregando] = useState(true);

  async function atualizar(): Promise<Conta[]> {
    // Não usar Promise.all: se eventos falharem, as contas não podem desaparecer.
    const contasNovas = await requisicao<Conta[]>('/admin/usuarios');
    if (!Array.isArray(contasNovas)) throw new Error('A API retornou um formato inválido para contas.');
    setContas(contasNovas);
    const auxiliares = await Promise.allSettled([
      requisicao<PessoaResumo[]>('/admin/pessoas-resumo'),
      requisicao<Evento[]>('/eventos?limite=200'),
      requisicao<Coordenacao[]>('/admin/coordenacoes'),
    ]);
    const problemas: string[] = [];
    const p = auxiliares[0];
    if (p.status === 'fulfilled' && Array.isArray(p.value)) setPessoas(p.value);
    else problemas.push('cadastros de Pessoas');
    const ev = auxiliares[1];
    if (ev.status === 'fulfilled' && Array.isArray(ev.value)) setEventos(ev.value);
    else problemas.push('eventos');
    const coord = auxiliares[2];
    if (coord.status === 'fulfilled' && Array.isArray(coord.value)) setCoordenacoes(coord.value);
    else problemas.push('vínculos de coordenadores');
    setAviso(problemas.length ? 'Contas carregadas, mas não foi possível consultar: ' + problemas.join(', ') + '.' : '');
    return contasNovas;
  }

  useEffect(() => {
    void atualizar().catch((e: Error) => setErro('Não foi possível consultar as contas no banco: ' + e.message))
      .finally(() => setCarregando(false));
  }, []);

  async function criar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    setMensagem(''); setErro(''); setOcupado(true);
    let aceito = false;
    try {
      const emailNormalizado = email.trim().toLowerCase();
      if (papel === 'PESSOA' && !pessoaId) {
        throw new Error('Para a conta Pessoa, selecione antes um cadastro existente na lista de Pessoas.');
      }
      const criada = await requisicao<{id: number; email: string; papel: Papel}>(
        '/admin/usuarios',
        { email: emailNormalizado, senha, papel, pessoaId: pessoaId ? Number(pessoaId) : null },
      );
      aceito = true;
      setSenha(''); // Não manter a senha em memória após uma criação aceita.
      if (typeof criada?.id !== 'number' || !Number.isInteger(criada.id)) {
        throw new Error('A API aceitou a solicitação, mas não retornou o identificador da conta.');
      }
      const lista = await atualizar();
      const confirmada = lista.some((u) =>
        u.id === criada.id && u.email === emailNormalizado && u.papel === papel && u.ativo,
      );
      if (!confirmada) {
        throw new Error('A API aceitou a criação, mas a conta não apareceu na consulta posterior.');
      }
      setEmail(''); setPessoaId('');
      setMensagem(`Conta ${criada.email} confirmada no PostgreSQL (ID ${criada.id}).`);
    } catch (e) {
      const detalhe = e instanceof Error ? e.message : 'Erro desconhecido';
      setErro((aceito
        ? 'Cadastro possivelmente gravado, mas a confirmação falhou. Atualize a lista antes de tentar criar novamente. '
        : 'A conta NÃO foi confirmada. ') + detalhe);
    } finally { setOcupado(false); }
  }

  async function atribuir(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    setMensagem(''); setErro(''); setOcupado(true);
    let aceito = false;
    try {
      const idUsuario = Number(usuarioCoord);
      const idEvento = Number(eventoCoord);
      await requisicao('/admin/coordenacoes', { usuarioId: idUsuario, eventoId: idEvento });
      aceito = true;
      await atualizar();
      const dados = await requisicao<Coordenacao[]>('/admin/coordenacoes');
      if (!dados.some((x) => x.usuarioId === idUsuario && x.eventoId === idEvento)) {
        throw new Error('A atribuição não apareceu na consulta de confirmação.');
      }
      setCoordenacoes(dados);
      setMensagem('Vínculo Coordenador–Evento gravado e confirmado no PostgreSQL.');
    } catch (e) {
      const detalhe = e instanceof Error ? e.message : 'Erro desconhecido';
      setErro((aceito
        ? 'A atribuição pode ter sido gravada. Atualize a lista antes de repetir. '
        : 'A atribuição não foi confirmada. ') + detalhe);
    } finally { setOcupado(false); }
  }

  // Fase 10: revogar acesso exige confirmacao explicita e consulta posterior ao banco.
  async function alternarConta(conta: Conta) {
    if (ocupado || conta.papel === 'ADMIN_GERAL') return;
    const novoEstado = !conta.ativo;
    if (!window.confirm(`${novoEstado ? 'Reativar' : 'Desativar'} a conta ${conta.email}?`)) return;
    setMensagem(''); setErro(''); setOcupado(true);
    let gravado = false;
    try {
      await requisicao('/admin/usuarios/estado', {usuarioId: conta.id, ativo: novoEstado});
      gravado = true;
      const lista = await atualizar();
      if (!lista.some(x => x.id === conta.id && x.ativo === novoEstado))
        throw new Error('Estado nao confirmado apos nova consulta ao PostgreSQL.');
      setMensagem(`Conta ${conta.email}: ${novoEstado ? 'reativada' : 'desativada'} e confirmada no banco.`);
      await atualizarAuditoria();
    } catch (e) {
      setErro(`${gravado ? 'Alteracao possivelmente gravada; atualize antes de repetir. ' : ''}${e instanceof Error ? e.message : 'Erro inesperado'}`);
    } finally { setOcupado(false); }
  }

  async function alterarPerfil(conta: Conta) {
    if (ocupado || carregando || !conta.ativo || conta.id === usuarioAtualId) return;
    const destino = papeisPendentes[conta.id] ?? conta.papel;
    if (destino === conta.papel) return;
    if (destino === 'PESSOA' && conta.pessoaId === null) {
      setErro('Essa conta nao esta vinculada a uma Pessoa cadastrada. Nao pode ser rebaixada para Pessoa.');
      return;
    }
    if (!window.confirm(`Alterar ${conta.email} de ${conta.papel} para ${destino}? As sessoes serao encerradas e os vinculos de coordenacao removidos se necessario.`)) return;
    setMensagem(''); setErro(''); setOcupado(true);
    let aceito = false;
    try {
      await requisicao('/admin/usuarios/papel', { usuarioId: conta.id, papel: destino });
      aceito = true;
      const lista = await atualizar();
      if (!lista.some(u => u.id === conta.id && u.papel === destino))
        throw new Error('Alteracao aceita, mas nao confirmada na consulta ao banco.');
      setPapeisPendentes(antigos => {
        const proximos = { ...antigos };
        delete proximos[conta.id];
        return proximos;
      });
      setMensagem(`Perfil de ${conta.email} alterado para ${destino}. Sessoes anteriores encerradas.`);
      await atualizarAuditoria();
    } catch (e) {
      setErro((aceito ? 'A alteracao pode ter sido gravada; atualize antes de tentar novamente. ' : '') +
        (e instanceof Error ? e.message : 'Erro inesperado'));
    } finally { setOcupado(false); }
  }

  async function removerVinculo(v: Coordenacao) {
    if (ocupado) return;
    if (!window.confirm(`Remover a atribuicao de ${v.email} ao evento ${v.evento}?`)) return;
    setMensagem(''); setErro(''); setOcupado(true);
    let gravado = false;
    try {
      await requisicao('/admin/coordenacoes/remover', {usuarioId: v.usuarioId, eventoId: v.eventoId});
      gravado = true;
      await atualizar();
      const atuais = await requisicao<Coordenacao[]>('/admin/coordenacoes');
      setCoordenacoes(atuais);
      if (atuais.some(x => x.usuarioId === v.usuarioId && x.eventoId === v.eventoId))
        throw new Error('Remocao ainda aparece na lista retornada pelo banco.');
      setMensagem('Atribuicao removida e confirmada no PostgreSQL.');
      await atualizarAuditoria();
    } catch (e) {
      setErro(`${gravado ? 'Alteracao possivelmente gravada; atualize antes de repetir. ' : ''}${e instanceof Error ? e.message : 'Erro inesperado'}`);
    } finally { setOcupado(false); }
  }

  async function atualizarAuditoria() {
    try { setAuditoria(await requisicao<AuditoriaAcesso[]>('/admin/auditoria-acessos')); }
    catch { setAuditoria([]); }
  }

  async function recarregar() {
    setErro(''); setMensagem(''); setCarregando(true);
    try { await atualizar(); setMensagem('Dados recarregados do PostgreSQL.'); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Falha ao recarregar'); }
    finally { setCarregando(false); }
  }

  return <div className="cf-acesso-conteudo">
    <h2>Gerenciar acessos</h2>
    <p>Somente o Administrador Geral cria contas. Contas e atribuições são verificadas no PostgreSQL antes de mostrar confirmação.</p>
    {mensagem && <p role="status" className="cf-acesso-aviso">{mensagem}</p>}
    {erro && <p role="alert" className="cf-acesso-erro">{erro}</p>}
    {aviso && <p role="status" className="cf-acesso-observacao">{aviso}</p>}
    <button type="button" className="cf-acesso-botao-sec" onClick={() => void recarregar()} disabled={ocupado || carregando}>
      {carregando ? 'Consultando banco...' : 'Atualizar contas e vínculos'}
    </button>
    <div className="cf-acesso-duas">
      <form onSubmit={(e) => void criar(e)} className="cf-acesso-cartao">
        <h3>Criar conta</h3>
        <label>E-mail<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required autoComplete="off" /></label>
        <label>Senha inicial (mínimo 12 caracteres)<input value={senha} onChange={(e) => setSenha(e.target.value)} type="password" minLength={12} maxLength={128} required autoComplete="new-password" /></label>
        <label>Perfil<select value={papel} onChange={(e) => { setPapel(e.target.value as Papel); setPessoaId(''); }}>
          <option value="COORDENADOR">Coordenador</option><option value="PESSOA">Pessoa</option><option value="ADMIN_GERAL">Administrador Geral</option>
        </select></label>
        <label>Vínculo com pessoa cadastrada<select value={pessoaId} onChange={(e) => setPessoaId(e.target.value)} required={papel === 'PESSOA'}>
          <option value="">{papel === 'PESSOA' ? 'Selecione uma pessoa cadastrada' : 'Sem vínculo (opcional)'}</option>
          {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome} (#{p.id})</option>)}
        </select></label>
        {papel === 'PESSOA' && pessoas.length === 0 && <p className="cf-acesso-observacao">Cadastre primeiro uma Pessoa em Cadastros no banco → Pessoas.</p>}
        <button disabled={ocupado || carregando}>{ocupado ? 'Gravando...' : 'Criar e confirmar conta'}</button>
      </form>
      <form onSubmit={(e) => void atribuir(e)} className="cf-acesso-cartao">
        <h3>Atribuir evento a coordenador</h3>
        <label>Coordenador<select required value={usuarioCoord} onChange={(e) => setUsuarioCoord(e.target.value)}>
          <option value="">Selecione</option>
          {contas.filter((u) => u.papel === 'COORDENADOR' && u.ativo).map((u) => <option key={u.id} value={u.id}>{u.email}</option>)}
        </select></label>
        <label>Evento<select required value={eventoCoord} onChange={(e) => setEventoCoord(e.target.value)}>
          <option value="">Selecione</option>{eventos.map((ev) => <option key={ev.id} value={ev.id}>{ev.nome} (#{ev.id})</option>)}
        </select></label>
        <button disabled={ocupado || carregando}>Atribuir e confirmar</button>
      </form>
    </div>
    <h3>Contas confirmadas no banco ({contas.length})</h3>
    <p className="cf-acesso-observacao">Altere o perfil de uma conta existente sem duplicar a Pessoa ou redefinir a senha. A conta precisa estar ativa. O proprio administrador nao pode mudar seu perfil.</p>
    <div className="cf-acesso-tabela"><table><thead><tr><th>ID</th><th>Pessoa vinculada</th><th>E-mail</th><th>Perfil atual</th><th>Ativa</th><th>Alterar perfil</th><th>Conta</th></tr></thead><tbody>
      {contas.map((u) => <tr key={u.id}>
        <td>{u.id}</td>
        <td>{u.pessoaNome ?? (u.pessoaId ? `Pessoa #${u.pessoaId}` : 'Sem vinculo')}</td>
        <td>{u.email}</td>
        <td>{u.papel}</td>
        <td>{u.ativo ? 'Sim' : 'Nao'}</td>
        <td>{u.id === usuarioAtualId ? 'Sua conta (protegida)' : <>
          <select aria-label={`Novo perfil de ${u.email}`}
            value={papeisPendentes[u.id] ?? u.papel}
            onChange={e => setPapeisPendentes(antigos => ({ ...antigos, [u.id]: e.target.value as Papel }))}
            disabled={!u.ativo || ocupado || carregando}>
            <option value="PESSOA" disabled={u.pessoaId === null}>Pessoa</option>
            <option value="COORDENADOR">Coordenador</option>
            <option value="ADMIN_GERAL">Administrador geral</option>
          </select>
          <button type="button" disabled={!u.ativo || ocupado || carregando || (papeisPendentes[u.id] ?? u.papel) === u.papel}
            onClick={() => void alterarPerfil(u)}>Salvar perfil</button>
        </>}</td>
        <td>{u.papel === 'ADMIN_GERAL' ? 'Protegida contra desativacao' :
          <button type="button" disabled={ocupado || carregando} onClick={() => void alternarConta(u)}>
            {u.ativo ? 'Desativar' : 'Reativar'}</button>}</td>
      </tr>)}
    </tbody></table></div>
    {contas.length === 0 && !carregando && <p className="cf-acesso-observacao">Nenhuma conta retornada. Verifique a conexão com a API.</p>}
    <h3>Eventos atribuídos a coordenadores ({coordenacoes.length})</h3>
    <div className="cf-acesso-tabela"><table><thead><tr><th>Coordenador</th><th>Evento</th><th>Ação</th></tr></thead><tbody>
      {coordenacoes.map((v) => <tr key={`${v.usuarioId}-${v.eventoId}`}><td>{v.email}</td><td>{v.evento}</td>
        <td><button type="button" disabled={ocupado || carregando} onClick={() => void removerVinculo(v)}>Remover vínculo</button></td></tr>)}
    </tbody></table></div>
    <CoordenacoesAreas />
    <h3>Histórico de alterações de acesso</h3>
    <button type="button" className="cf-acesso-botao-sec" disabled={ocupado} onClick={() => void atualizarAuditoria()}>Atualizar histórico</button>
    <div className="cf-acesso-tabela"><table><thead><tr><th>Quando</th><th>Operação</th><th>Conta</th><th>Administrador</th></tr></thead><tbody>
      {auditoria.map(a => <tr key={a.id}><td>{new Date(a.realizadoEm).toLocaleString('pt-BR')}</td>
        <td>{a.operacao === 'ALTERAR_PAPEL' && a.papelAnterior && a.papelNovo ? `${a.papelAnterior} → ${a.papelNovo}` : a.operacao}</td><td>{a.email}</td><td>{a.realizadoPor}</td></tr>)}
    </tbody></table></div>
  </div>;
}
export default function PortalAcesso({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [secao, setSecao] = useState<SecaoMenu>('sistema');
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    requisicao<{usuario: Usuario}>('/auth/me').then((x) => setUsuario(x.usuario))
      .catch(() => setUsuario(null)).finally(() => setCarregando(false));
  }, []);
  useEffect(() => {
    if (usuario?.papel === 'ADMIN_GERAL' && location.pathname === '/') {
      navigate('/dashboard', { replace: true });
    }
  }, [usuario?.papel, location.pathname, navigate]);

  useEffect(() => {
    if (!usuario) return;
    let ativo = true;
    // Revalidar a sessão quando o aplicativo abre e periodicamente.
    // Erros de rede não são tratados como expiração; apenas HTTP 401.
    async function verificarSessao() {
      try {
        await requisicao('/auth/me');
      } catch (e) {
        const status = (e as { statusHttp?: number } | null)?.statusHttp;
        if (ativo && status === 401) {
          setUsuario(null);
          setSecao('sistema');
          setErro('Sua sessão expirou. Entre novamente para continuar.');
          navigate('/', { replace: true });
        }
      }
    }
    void verificarSessao();
    const intervalo = window.setInterval(() => void verificarSessao(), 60000);
    window.addEventListener('focus', verificarSessao);
    return () => {
      ativo = false;
      window.clearInterval(intervalo);
      window.removeEventListener('focus', verificarSessao);
    };
  }, [usuario?.id, navigate]);

  async function entrar(e: FormEvent) {
    e.preventDefault(); setOcupado(true); setErro('');
    try { const dados = await requisicao<{ usuario: Usuario }>('/auth/login', {email,senha}); setUsuario(dados.usuario); setSecao('sistema'); setSenha(''); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Falha de conexão'); }
    finally { setOcupado(false); }
  }
  async function sair() {
    let aviso = '';
    try {
      await requisicao('/auth/logout', {});
    } catch (e) {
      // Sessão já vencida: o backend pode responder 401 ao próprio logout.
      // Para outras falhas, retirar a interface autenticada, mas avisar que
      // não foi possível confirmar a revogação da sessão no servidor.
      const status = (e as { statusHttp?: number } | null)?.statusHttp;
      if (status !== 401) {
        aviso = 'A interface foi fechada, mas não foi possível confirmar a saída no servidor. '
          + 'Se a conta reaparecer ao recarregar, reconecte a API e tente sair novamente.';
      }
    }
    setUsuario(null);
    setSecao('sistema');
    setEmail('');
    setSenha('');
    setErro(aviso);
    navigate('/', { replace: true });
  }
  if (carregando) return <div className="cf-acesso-raiz"><p className="cf-acesso-central">Verificando sessão...</p></div>;
  if (!usuario && cadastroAberto) return <CadastroPublico
    onVoltar={() => { setCadastroAberto(false); setErro(''); }}
    onCriado={(novo) => {
      setUsuario(novo);
      setCadastroAberto(false);
      setSecao('sistema');
      setEmail(''); setSenha(''); setErro('');
      navigate('/', { replace: true });
    }}
  />;
  if (!usuario) return <main className="cf-acesso-raiz cf-acesso-entrada"><form className="cf-acesso-login" onSubmit={entrar}>
    <div className="cf-acesso-marca">ChamaFé</div><h1>Entrar no sistema</h1>
    <p>Administrador Geral, Coordenador e Pessoa usam a mesma tela. O acesso é definido pelas permissões de cada conta.</p>
    <label>E-mail<input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}/></label>
    <label>Senha<input type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)}/></label>
    {erro && <p className="cf-acesso-erro" role="alert">{erro}</p>}
    <button disabled={ocupado}>{ocupado ? 'Verificando...' : 'Entrar'}</button>
    <button type="button" className="cf-abrir-cadastro" disabled={ocupado}
      onClick={() => { setErro(''); setCadastroAberto(true); }}>Criar minha conta</button>
    <p className="cf-acesso-observacao">No desenvolvimento, abra este site por http://127.0.0.1:5173 e mantenha a API em execução.</p>
  </form></main>;
  let conteudo: ReactNode;
  if (secao === 'senha') {
    conteudo = <TrocarSenha onConcluido={() => setSecao('sistema')} />;
  } else if (usuario.papel === 'ADMIN_GERAL') {
    switch (secao) {
      case 'gerenciar': conteudo = <GerenciarAcessos usuarioAtualId={usuario.id} />; break;
      case 'cadastros': conteudo = <CadastrosBanco />; break;
      case 'operacao': conteudo = <OperacaoEquipes />; break;
      case 'gestao': conteudo = <GestaoComplementar papel={usuario.papel} />; break;
      default: conteudo = children;
    }
  } else if (usuario.papel === 'COORDENADOR') {
    if (secao === 'operacao') conteudo = <OperacaoEquipes />;
    else if (secao === 'gestao') conteudo = <GestaoComplementar papel={usuario.papel} />;
    else conteudo = <AreaCoordenador usuario={usuario} />;
  } else {
    conteudo = <AreaPessoa secao={secao} />;
  }

  return <div className="cf-acesso-autenticado cf-app-com-menu">
    <Sidebar
      usuario={usuario}
      secao={secao}
      onSelecionar={setSecao}
      onSair={() => void sair()}
    />
    <div className="cf-app-conteudo" role="main" id="conteudo-do-sistema">
      {erro && <p role="alert" className="cf-acesso-erro cf-erro-global">{erro}</p>}
      {conteudo}
    </div>
  </div>;
}
