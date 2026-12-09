import { useCallback, useEffect, useState, type FormEvent } from 'react';
import './PortalPessoa.css';
import PerfilSaude from './PerfilSaude';
import type { SecaoMenu } from './Sidebar';

// O proxy do Vite entrega /api sob a mesma origem do site (Etapa 22).
const API = '/api';
type Perfil = { id: number; nome: string; email: string | null; telefone: string | null; data_nascimento: string | null;
 cpf_cadastrado:boolean; cep:string|null; logradouro:string|null; numero:string|null; complemento:string|null; bairro:string|null; cidade:string|null; uf:string|null };
type Evento = { id: number; nome: string; tipo_evento: string; data_inicio: string;
  data_fim: string; limite_participantes: number; vagas_disponiveis: number | null };
type Inscricao = { id: number; evento_id: number; nome: string; tipo_evento: string;
  data_inicio: string; status_evento: string; status_inscricao: string; criado_em: string; responsavel: string };
type Resultado = { id: number; statusInscricao: string; motivo: string };
type Area = {id:number;nome:string};
type Historico = {evento_id:number;evento:string;tipo_evento:string;data_inicio:string;data_fim:string;papel:string;area:string|null;resultado:string};
const enderecoVazio = () => ({cep:'',logradouro:'',numero:'',complemento:'',bairro:'',cidade:'',uf:''});

async function api<T>(rota: string, metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET', corpo?: unknown): Promise<T> {
  const resposta = await fetch(API + rota, {
    method: metodo,
    credentials: 'include',
    headers: metodo === 'GET' ? undefined : { 'Content-Type': 'application/json', 'X-ChamaFe-Request': '1' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const dados: unknown = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const mensagem = dados && typeof dados === 'object' && 'message' in dados
      ? (dados as { message: string | string[] }).message : `Falha na conexão (HTTP ${resposta.status})`;
    throw new Error(Array.isArray(mensagem) ? mensagem.join('; ') : String(mensagem));
  }
  return dados as T;
}
function hojeBrasilia(): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const valor = (tipo: string) => partes.find(p => p.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}
function dataLocal(iso: string) { return iso?.slice(0, 10) ?? ''; }
function formatarData(iso: string) {
  const dia = dataLocal(iso);
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}` : 'Não informada';
}
function menorDeIdade(nascimento: string | null): boolean {
  if (!nascimento) return false;
  const n = dataLocal(nascimento);
  const hoje = new Date();
  const ano = hoje.getFullYear() - Number(n.slice(0, 4));
  const passou = `${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}` >= n.slice(5, 10);
  return ano - (passou ? 0 : 1) < 18;
}
function estadoInscricao(i: Inscricao): string {
  if (i.status_inscricao === 'Aprovado') return 'Inscrição confirmada';
  if (i.responsavel?.trim()) return 'Aguardando conferência da autorização do responsável';
  return 'Lista de espera — aguardando vaga';
}

export default function PortalPessoa({ secao = "sistema" }: { secao?: SecaoMenu }) {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [telefone, setTelefone] = useState('');
  const [nascimento, setNascimento] = useState('');
  const [cpf, setCpf] = useState('');
  const [endereco,setEndereco] = useState(enderecoVazio);
  const [historico,setHistorico] = useState<Historico[]>([]);
  const [areas,setAreas] = useState<Area[]>([]);
  const [preferencias,setPreferencias] = useState<Record<number,{principal:string;alternativa:string}>>({});
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [responsaveis, setResponsaveis] = useState<Record<number, string>>({});
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  const atualizar = useCallback(async () => {
    const [p, e, i, h, a] = await Promise.all([
      api<Perfil>('/pessoa/auto/perfil'),
      api<Evento[]>('/pessoa/auto/eventos'),
      api<Inscricao[]>('/pessoa/auto/inscricoes'),
      api<Historico[]>('/evolucao/meu-historico'),
      api<Area[]>('/evolucao/areas'),
    ]);
    setPerfil(p);
    setTelefone(p.telefone ?? '');
    setNascimento(dataLocal(p.data_nascimento ?? ''));
    setEventos(e);
    setInscricoes(i);setHistorico(h);setAreas(a);
    setEndereco({cep:p.cep??'',logradouro:p.logradouro??'',numero:p.numero??'',complemento:p.complemento??'',bairro:p.bairro??'',cidade:p.cidade??'',uf:p.uf??''});
  }, []);

  useEffect(() => {
    let ativo = true;
    void atualizar().catch((e: unknown) => {
      if (ativo) setErro(e instanceof Error ? e.message : 'Não foi possível carregar seus dados');
    }).finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [atualizar]);

  async function executar<T>(operacao: () => Promise<T>, mensagem: string | ((resultado: T) => string)) {
    if (ocupado) return;
    setErro(''); setAviso(''); setOcupado(true);
    try {
      const resultado = await operacao();
      const texto = typeof mensagem === 'function' ? mensagem(resultado) : mensagem;
      setAviso(texto);
      try { await atualizar(); }
      catch { setAviso(`${texto} Não foi possível atualizar a lista; use o botão Atualizar dados.`); }
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível concluir.'); }
    finally { setOcupado(false); }
  }

  function salvarMeusDados(e: FormEvent) {
    e.preventDefault();
    const corpo: { telefone:string;dataNascimento?:string;cpf?:string;cep:string;logradouro:string;numero:string;complemento:string;bairro:string;cidade:string;uf:string } = {telefone,...endereco};
    if (!perfil?.cpf_cadastrado && cpf.trim()) corpo.cpf=cpf.trim();
    if (perfil && !perfil.data_nascimento) {
      if (!nascimento) { setErro('Informe sua data de nascimento para continuar.'); return; }
      corpo.dataNascimento = nascimento;
    }
    void executar(() => api('/pessoa/auto/perfil', 'PATCH', corpo), 'Seus dados foram salvos.');
  }
  function inscrever(evento: Evento) {
    if (!perfil?.data_nascimento) {
      setErro('Antes de se inscrever, abra Meus dados no menu lateral e informe sua data de nascimento.');
      return;
    }
    const menor = menorDeIdade(perfil.data_nascimento);
    const responsavel = (responsaveis[evento.id] ?? '').trim();
    if (menor && responsavel.length < 5) {
      setErro('Para menores de idade, informe o nome completo do responsável neste evento.');
      return;
    }
    const reciclagem = evento.tipo_evento.toLocaleLowerCase('pt-BR') === 'reciclagem';
    const preferencia = preferencias[evento.id] ?? {principal:'',alternativa:''};
    if (reciclagem && !preferencia.principal) { setErro('Escolha em qual área deseja servir no próximo ano.'); return; }
    if (reciclagem && preferencia.principal === preferencia.alternativa) { setErro('Escolha áreas distintas.'); return; }
    const corpo = {
      eventoId:evento.id,
      ...(menor?{responsavel}:{}),
      ...(reciclagem?{areaPreferidaId:Number(preferencia.principal),segundaAreaId:preferencia.alternativa?Number(preferencia.alternativa):null}:{})
    };
    void executar(() => api<Resultado>('/pessoa/auto/inscricoes', 'POST', corpo), (resultado) => {
      if (resultado.motivo === 'verificar_autorizacao_responsavel')
        return 'Solicitação recebida. A participação depende da verificação da autorização do responsável.';
      if (resultado.statusInscricao === 'Lista de espera')
        return 'Seu nome está na lista de espera. Ainda não há vaga confirmada.';
      return 'Inscrição confirmada! Você já está na lista do evento.';
    });
  }
  function cancelar(i: Inscricao) {
    if (!window.confirm(`Cancelar sua inscrição em ${i.nome}?`)) return;
    void executar(() => api(`/pessoa/auto/inscricoes/${i.id}`, 'DELETE'), 'Sua inscrição foi cancelada.');
  }

  if (carregando) return <main className="cf-pessoa cf-acesso-conteudo" aria-busy="true"><p>Carregando eventos...</p></main>;
  const menor = menorDeIdade(perfil?.data_nascimento ?? null);
  const porEvento = new Map(inscricoes.map(i => [i.evento_id, i]));
  const titulos: Record<string, { titulo: string; texto: string }> = {
    sistema: { titulo: 'Eventos disponíveis', texto: 'Escolha um evento e toque em Inscrever-me.' },
    pessoa_inscricoes: { titulo: 'Minhas inscrições', texto: 'Veja suas vagas confirmadas e solicitações.' },
    pessoa_historico: { titulo: 'Meu histórico de eventos', texto: 'Inscrições, escalas e presenças verificadas no banco.' },
    pessoa_dados: { titulo: 'Meus dados', texto: 'Complete seus dados de contato após criar a conta.' },
    pessoa_saude: { titulo: 'Saúde e emergência', texto: 'Informações opcionais para os cuidados nos eventos.' },
  };
  const visao = titulos[secao] ?? titulos.sistema;
  return <main className="cf-pessoa cf-acesso-conteudo">
    <div className="cf-pessoa-titulo">
      <div><h2>{visao.titulo}</h2><p>{visao.texto}</p></div>
      <button type="button" className="cf-pessoa-atualizar" disabled={ocupado}
        onClick={() => void executar(async () => {}, 'Lista atualizada.')}>Atualizar dados</button>
    </div>
    {erro && <p className="cf-pessoa-erro" role="alert">{erro}</p>}
    {aviso && <p className="cf-pessoa-aviso" role="status">{aviso}</p>}

    {secao === 'pessoa_dados' && <section className="cf-pessoa-cartao" id="dados-pessoais" aria-labelledby="titulo-dados">
      <h3 id="titulo-dados">Informações pessoais</h3>
      {perfil ? <>
        <p><strong>{perfil.nome}</strong> · {perfil.email || 'E-mail não informado'}</p>
        <form className="cf-pessoa-form" onSubmit={salvarMeusDados}>
          <label>Telefone de contato <input value={telefone} maxLength={30}
            onChange={e => setTelefone(e.target.value)} autoComplete="tel" placeholder="(00) 00000-0000" /></label>
          {perfil.data_nascimento ? <p className="cf-pessoa-dado"><strong>Data de nascimento:</strong> {formatarData(perfil.data_nascimento)}
            <span className="cf-pessoa-nota">Para corrigir a data, procure a administração.</span></p> :
            <label>Data de nascimento (necessária para se inscrever)
              <input type="date" value={nascimento} required min="1900-01-01"
                max={new Date().toISOString().slice(0, 10)} onChange={e => setNascimento(e.target.value)} />
            </label>}
          <h4>Documento e localização</h4>
          {perfil.cpf_cadastrado ? <p>CPF já cadastrado. Para corrigir, procure a administração.</p> :
            <label>CPF (opcional, 11 dígitos) <input value={cpf} inputMode="numeric" autoComplete="off" maxLength={14} placeholder="000.000.000-00" onChange={e=>setCpf(e.target.value)}/></label>}
          <label>CEP<input value={endereco.cep} maxLength={9} placeholder="00000-000" onChange={e=>setEndereco(v=>({...v,cep:e.target.value}))}/></label>
          <label>Logradouro<input value={endereco.logradouro} maxLength={160} onChange={e=>setEndereco(v=>({...v,logradouro:e.target.value}))}/></label>
          <label>Número<input value={endereco.numero} maxLength={20} onChange={e=>setEndereco(v=>({...v,numero:e.target.value}))}/></label>
          <label>Complemento<input value={endereco.complemento} maxLength={120} onChange={e=>setEndereco(v=>({...v,complemento:e.target.value}))}/></label>
          <label>Bairro<input value={endereco.bairro} maxLength={100} onChange={e=>setEndereco(v=>({...v,bairro:e.target.value}))}/></label>
          <label>Cidade<input value={endereco.cidade} maxLength={100} onChange={e=>setEndereco(v=>({...v,cidade:e.target.value}))}/></label>
          <label>UF<input value={endereco.uf} maxLength={2} placeholder="PR" onChange={e=>setEndereco(v=>({...v,uf:e.target.value.toUpperCase()}))}/></label>
          <p className="cf-pessoa-nota">Endereço informado manualmente. O ChamaFé não acessa sua localização GPS.</p>
          <button type="submit" disabled={ocupado}>{ocupado ? 'Salvando...' : 'Salvar meus dados'}</button>
        </form>
      </> : <p>Seu cadastro pessoal não está vinculado à conta. Procure a administração.</p>}
    </section>}

    {secao === 'pessoa_saude' && <PerfilSaude />}

    {secao === 'sistema' && <section className="cf-pessoa-cartao" aria-labelledby="titulo-eventos">
      <h3 id="titulo-eventos">Inscrições abertas</h3>
      <p className="cf-pessoa-nota">Também aparecem eventos que começam hoje, enquanto estiverem com inscrições abertas.</p>
      {eventos.length === 0 ? <p>Nenhum evento está recebendo inscrições neste momento.</p> :
        <div className="cf-pessoa-grade">{eventos.map(evento => {
          const existente = porEvento.get(evento.id);
          const semVaga = evento.vagas_disponiveis === 0;
          return <article className="cf-pessoa-evento" key={evento.id}>
            <div className="cf-pessoa-evento-cabecalho"><h4>{evento.nome}</h4>
              <span className="cf-pessoa-etiqueta">Inscrições abertas</span></div>
            <p>{evento.tipo_evento} · {formatarData(evento.data_inicio)}</p>
            <p className="cf-pessoa-vagas">{evento.vagas_disponiveis === null ? 'Vagas sem limite definido' : semVaga ? 'Vagas preenchidas — lista de espera' : `${evento.vagas_disponiveis} vaga(s) disponível(is)`}</p>
            {existente ? <p className="cf-pessoa-ja">{estadoInscricao(existente)}</p> : <>
              {menor && <div className="cf-pessoa-responsavel">
                <label htmlFor={`responsavel-${evento.id}`}>Nome completo do responsável</label>
                <input id={`responsavel-${evento.id}`} value={responsaveis[evento.id] ?? ''} maxLength={160}
                  onChange={e => setResponsaveis(v => ({ ...v, [evento.id]: e.target.value }))}
                  placeholder="Nome do pai, mãe ou responsável" />
                <p className="cf-pessoa-nota">O pedido ficará aguardando a conferência da autorização do responsável. Informar o nome não substitui essa autorização.</p>
              </div>}
              {evento.tipo_evento.toLocaleLowerCase('pt-BR')==='reciclagem' && <div className="cf-pessoa-responsavel">
                <p>Indique onde gostaria de servir no próximo ano. É uma preferência, não uma escala.</p>
                <label>1ª preferência<select required value={preferencias[evento.id]?.principal??''}
                  onChange={e=>setPreferencias(v=>({...v,[evento.id]:{principal:e.target.value,alternativa:v[evento.id]?.alternativa??''}}))}>
                  <option value="">Selecione</option>{areas.map(a=><option key={a.id} value={a.id}>{a.nome}</option>)}
                </select></label>
                <label>2ª preferência (opcional)<select value={preferencias[evento.id]?.alternativa??''}
                  onChange={e=>setPreferencias(v=>({...v,[evento.id]:{principal:v[evento.id]?.principal??'',alternativa:e.target.value}}))}>
                  <option value="">Sem segunda preferência</option>{areas.map(a=><option key={a.id} value={a.id}>{a.nome}</option>)}
                </select></label>
              </div>}
              <button type="button" className="cf-pessoa-principal" disabled={ocupado || !perfil}
                onClick={() => inscrever(evento)}>{menor ? 'Solicitar com responsável' : semVaga ? 'Entrar na lista de espera' : 'Inscrever-me'}</button>
            </>}
          </article>;
        })}</div>}
    </section>}

    {secao === 'pessoa_historico' && <section className="cf-pessoa-cartao">
      <h3>Eventos em que fui campista ou servo</h3>
      <p className="cf-pessoa-nota">Inscrição ou escala não comprovam comparecimento. Na ausência de confirmação, o histórico informa isso explicitamente.</p>
      {historico.length===0?<p>Nenhuma inscrição ou escala registrada no PostgreSQL.</p>:
      <div className="cf-acesso-tabela"><table><thead><tr><th>Evento</th><th>Período</th><th>Papel</th><th>Equipe</th><th>Resultado</th></tr></thead><tbody>
      {historico.map((h,i)=><tr key={`${h.evento_id}-${h.papel}-${i}`}><td>{h.evento} ({h.tipo_evento})</td><td>{formatarData(h.data_inicio)} – {formatarData(h.data_fim)}</td><td>{h.papel}</td><td>{h.area??'—'}</td><td>{h.resultado}</td></tr>)}
      </tbody></table></div>}
    </section>}

    {secao === 'pessoa_inscricoes' && <section className="cf-pessoa-cartao" aria-labelledby="titulo-minhas-inscricoes">
      <h3 id="titulo-minhas-inscricoes">Inscrições realizadas</h3>
      {inscricoes.length === 0 ? <p>Você ainda não se inscreveu em nenhum evento.</p> :
        <div className="cf-pessoa-grade">{inscricoes.map(i => <article className="cf-pessoa-evento" key={i.id}>
          <h4>{i.nome}</h4><p>{formatarData(i.data_inicio)}</p>
          <p className="cf-pessoa-ja">{estadoInscricao(i)}</p>
          {i.status_evento === 'Inscrições abertas' && dataLocal(i.data_inicio) >= hojeBrasilia() ?
            <button type="button" className="cf-pessoa-secundario"
              disabled={ocupado} onClick={() => cancelar(i)}>Cancelar minha inscrição</button> :
            <p className="cf-pessoa-nota" role="status">
              {dataLocal(i.data_inicio) < hojeBrasilia()
                ? 'O evento já começou ou sua data passou. O cancelamento online não está disponível; procure a administração.'
                : 'As inscrições foram encerradas. Para solicitar cancelamento, procure a administração.'}
            </p>}
        </article>)}</div>}
    </section>}
  </main>;
}
