import { useEffect, useState } from 'react';
import './AvisosCuidadoEventos.css';

type EventoAviso={eventoId:number;nome:string;quantidade:number;compartilhados:number};
type Pessoa={pessoaId:number;nome:string;situacao:string;apoioEspecial:boolean};
type Dados={alergias:string;condicoesSaude:string;medicamentos:string;restricoesAlimentares:string;
 necessidadesAcessibilidade:string;cuidadosImportantes:string;emergenciaNome:string;emergenciaTelefone:string;apoioEspecial:boolean};
type Detalhes={pessoa:{nome:string;situacao:string};dados:Dados};
async function buscar<T>(rota:string):Promise<T>{
 const r=await fetch('/api/gestao/saude'+rota,{credentials:'include',cache:'no-store'});
 const d:unknown=await r.json().catch(()=>null);
 if(!r.ok){
  if(r.status===403)throw new Error('A conta autenticada nesta sessão não tem permissão para consultar cuidados. Se você entrou como Pessoa e Administrador em abas do mesmo navegador, os cookies são compartilhados. Utilize perfis ou navegadores separados e faça login novamente.');
  if(r.status===401)throw new Error('Sua sessão expirou ou foi substituída. Entre novamente na conta autorizada.');
  if(r.status===404)throw new Error('Não foi possível localizar esse evento, participante ou compartilhamento autorizado. Confira inscrição, consentimento e prazo do evento.');
  const m=d&&typeof d==='object'&&'message'in d?(d as {message:string|string[]}).message:`Erro HTTP ${r.status}`;
  throw new Error(Array.isArray(m)?m.join('; '):String(m));
 }
 return d as T;
}
const informacoes:Array<{chave:Exclude<keyof Dados,'apoioEspecial'>;titulo:string}>=[
 {chave:'alergias',titulo:'Alergias'},{chave:'condicoesSaude',titulo:'Condições importantes'},
 {chave:'medicamentos',titulo:'Medicamentos'},{chave:'restricoesAlimentares',titulo:'Alimentação'},
 {chave:'necessidadesAcessibilidade',titulo:'Acessibilidade'},{chave:'cuidadosImportantes',titulo:'Orientações'},
 {chave:'emergenciaNome',titulo:'Contato de emergência'},{chave:'emergenciaTelefone',titulo:'Telefone de emergência'},
];
export default function AvisosCuidadoEventos(){
 const [eventos,setEventos]=useState<EventoAviso[]>([]);
 const [evento,setEvento]=useState<number|null>(null);
 const [pessoas,setPessoas]=useState<Pessoa[]>([]);
 const [detalhes,setDetalhes]=useState<Detalhes|null>(null);
 const [carregando,setCarregando]=useState(false);
 const [erro,setErro]=useState('');const [consultaEm,setConsultaEm]=useState('');
 async function atualizar(){
  setErro('');setCarregando(true);setDetalhes(null);
  try{
   const r=await buscar<{eventos:EventoAviso[];consultadoEm:string}>('/avisos');
   setEventos(r.eventos);setConsultaEm(r.consultadoEm);setEvento(null);setPessoas([]);
  }catch(e){setEventos([]);setConsultaEm('');setEvento(null);setPessoas([]);
   setErro(e instanceof Error?e.message:'Falha ao consultar os cuidados.');}
  finally{setCarregando(false);}
 }
 useEffect(()=>{void atualizar();},[]);
 useEffect(()=>{
  const esconder=()=>{if(document.visibilityState!=='visible')setDetalhes(null);};
  document.addEventListener('visibilitychange',esconder);
  return ()=>document.removeEventListener('visibilitychange',esconder);
 },[]);
 async function abrir(eventoId:number){
  if(evento===eventoId){setEvento(null);setPessoas([]);setDetalhes(null);return;}
  setErro('');setCarregando(true);setDetalhes(null);setPessoas([]);
  try{const r=await buscar<{pessoas:Pessoa[]}>(`/eventos/${eventoId}/avisos`);setPessoas(r.pessoas);setEvento(eventoId);}
  catch(e){setErro(e instanceof Error?e.message:'Falha ao consultar o evento.');}
  finally{setCarregando(false);}
 }
 async function consultarPessoa(pessoaId:number){
  if(evento===null||carregando)return;
  if(!window.confirm('Você consultará dados pessoais sensíveis compartilhados para cuidados neste evento. O acesso será registrado e deve ter finalidade legítima. Continuar?'))return;
  setErro('');setCarregando(true);setDetalhes(null);
  try{const r=await buscar<Detalhes>(`/eventos/${evento}/pessoas/${pessoaId}?finalidade=APOIO_EVENTO`);setDetalhes(r);}
  catch(e){setErro(e instanceof Error?e.message:'Você não tem autorização para este acesso.');}
  finally{setCarregando(false);}
 }
 const apoios=pessoas.filter(p=>p.apoioEspecial);
 const compartilhados=pessoas.filter(p=>!p.apoioEspecial);
 function mostrarPessoa(p:Pessoa){return <div className="cf-apoio-pessoa" key={p.pessoaId}>
   <span><strong>{p.nome}</strong> — {p.situacao}</span>
   <button type="button" disabled={carregando} onClick={()=>void consultarPessoa(p.pessoaId)}>Consultar orientações</button>
  </div>;}
 return <section className="cf-apoio-eventos" aria-label="Cuidados compartilhados nos eventos">
  <header className="cf-apoio-cabecalho"><div><h3>Cuidados compartilhados nos eventos</h3>
  <p>Quem autorizou a equipe a consultar orientações de cuidado. Solicitações de apoio são destacadas separadamente, sem mostrar diagnósticos nos avisos.</p></div>
  <button type="button" disabled={carregando} onClick={()=>void atualizar()}>Atualizar avisos</button></header>
  {erro&&<p className="cf-apoio-erro" role="alert">{erro}</p>}
  {carregando&&<p role="status">Consultando dados autorizados...</p>}
  {!carregando&&!erro&&eventos.length===0&&<p>Nenhum participante com compartilhamento autorizado foi encontrado nos eventos sob sua responsabilidade. Isso não garante que não haja pessoas precisando de cuidados.</p>}
  {eventos.map(e=><article className="cf-apoio-item" key={e.eventoId}>
   <div><strong>{e.nome}</strong>
    <p>{e.compartilhados} {e.compartilhados===1?'participante autorizou':'participantes autorizaram'} compartilhar cuidados.</p>
    {e.quantidade>0&&<p role="status"><strong>Atenção especial:</strong> {e.quantidade} {e.quantidade===1?'pedido de apoio.':'pedidos de apoio.'}</p>}
   </div>
   <button type="button" disabled={carregando} onClick={()=>void abrir(e.eventoId)}>
    {evento===e.eventoId?'Ocultar participantes':'Ver cuidados compartilhados'}</button>
   {evento===e.eventoId&&<div className="cf-apoio-lista">
    {apoios.length>0&&<div><h4>Solicitaram apoio especial ({apoios.length})</h4>{apoios.map(mostrarPessoa)}</div>}
    {compartilhados.length>0&&<div><h4>Compartilharam cuidados sem solicitar apoio ({compartilhados.length})</h4>{compartilhados.map(mostrarPessoa)}</div>}
    {pessoas.length===0&&<p>Nenhum compartilhamento válido para este evento.</p>}
    {detalhes&&<section className="cf-apoio-detalhes" aria-label="Orientações confidenciais de cuidado">
      <h4>Orientações de cuidado: {detalhes.pessoa.nome}</h4>
      <p><strong>Acesso restrito.</strong> Não copie estas informações para planilhas, mensagens ou relatórios.</p>
      {informacoes.filter(i=>detalhes.dados[i.chave].trim()).map(i=><p key={i.chave}><strong>{i.titulo}:</strong> {detalhes.dados[i.chave]}</p>)}
      <button type="button" onClick={()=>setDetalhes(null)}>Fechar orientações</button>
    </section>}
   </div>}
  </article>)}
  {consultaEm&&<small>Consulta realizada em {new Date(consultaEm).toLocaleString('pt-BR')}.</small>}
  <p className="cf-apoio-rodape">Somente adultos inscritos que autorizaram o compartilhamento podem aparecer aqui, dentro do prazo do evento. Coordenadores só consultam eventos atribuídos. Acessos são auditados. Para emergências, acione os serviços de atendimento apropriados.</p>
 </section>;
}
