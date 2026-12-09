import { useEffect, useState, type FormEvent } from 'react';
import './PerfilSaude.css';

type Dados = {
  alergias:string; condicoesSaude:string; medicamentos:string; restricoesAlimentares:string;
  necessidadesAcessibilidade:string; cuidadosImportantes:string; emergenciaNome:string;
  emergenciaTelefone:string; apoioEspecial:boolean;
};
const vazio:Dados={alergias:'',condicoesSaude:'',medicamentos:'',restricoesAlimentares:'',
  necessidadesAcessibilidade:'',cuidadosImportantes:'',emergenciaNome:'',emergenciaTelefone:'',apoioEspecial:false};
type Resposta={salvo:boolean;dados:Dados|null;compartilharComEquipe:boolean;atualizadoEm?:string};
type Acesso={realizado_em:string;evento_nome:string|null};

async function api<T>(rota:string, metodo:'GET'|'PATCH'|'DELETE', corpo?:unknown):Promise<T>{
 const r=await fetch('/api/pessoa/auto/saude'+rota,{method:metodo,credentials:'include',cache:'no-store',
   headers:metodo==='GET'?undefined:{'Content-Type':'application/json','X-ChamaFe-Request':'1'},
   body:corpo===undefined?undefined:JSON.stringify(corpo)});
 const payload:unknown=await r.json().catch(()=>null);
 if(!r.ok){
   const mensagem=payload&&typeof payload==='object'&&'message' in payload?
     (payload as {message:string|string[]}).message:`Erro HTTP ${r.status}`;
   if(r.status===404)throw new Error('Esta área não está ativa na API. Reinicie o backend e verifique as migrações 011 e 012.');
   throw new Error(Array.isArray(mensagem)?mensagem.join('; '):String(mensagem));
 }
 return payload as T;
}
const campos:Array<{chave:Exclude<keyof Dados,'apoioEspecial'>;rotulo:string;ajuda:string;linha?:boolean}>=[
 {chave:'alergias',rotulo:'Alergias importantes',ajuda:'Alimentos, medicamentos ou picadas que exigem atenção.',linha:true},
 {chave:'condicoesSaude',rotulo:'Condições de saúde relevantes',ajuda:'Somente informações necessárias para o cuidado durante o evento.',linha:true},
 {chave:'medicamentos',rotulo:'Medicamentos importantes',ajuda:'Informe somente o que a equipe precisaria saber em uma emergência.',linha:true},
 {chave:'restricoesAlimentares',rotulo:'Restrições alimentares',ajuda:'Exemplo: intolerância ou necessidade de alimentação específica.',linha:true},
 {chave:'necessidadesAcessibilidade',rotulo:'Acessibilidade e apoio',ajuda:'Exemplo: espaço acessível, auxílio para locomoção ou orientação.',linha:true},
 {chave:'cuidadosImportantes',rotulo:'Orientações para a equipe de apoio',ajuda:'Evite informações que não sejam necessárias.',linha:true},
 {chave:'emergenciaNome',rotulo:'Contato de emergência',ajuda:'Nome de uma pessoa que poderá ser procurada em caso de necessidade.'},
 {chave:'emergenciaTelefone',rotulo:'Telefone do contato',ajuda:'Inclua DDD.'},
];
export default function PerfilSaude(){
 const [dados,setDados]=useState<Dados>({...vazio});
 const [existe,setExiste]=useState(false);
 const [compartilhamentoAtivo,setCompartilhamentoAtivo]=useState(false);
 const [compartilhar,setCompartilhar]=useState(false);
 const [consentiu,setConsentiu]=useState(false);
 const [carregando,setCarregando]=useState(true);
 const [indisponivel,setIndisponivel]=useState(false);
 const [ocupado,setOcupado]=useState(false);
 const [erro,setErro]=useState('');const [aviso,setAviso]=useState('');
 const [acessos,setAcessos]=useState<Acesso[]|null>(null);const [erroAcessos,setErroAcessos]=useState('');
 useEffect(()=>{
  let ativo=true;
  void api<Resposta>('','GET').then(r=>{
    if(!ativo)return;
    setExiste(r.salvo);setDados({...vazio,...r.dados});
    setCompartilhamentoAtivo(r.compartilharComEquipe);
    setCompartilhar(r.compartilharComEquipe);
    setConsentiu(r.salvo);
  }).catch((e:unknown)=>{if(ativo){setIndisponivel(true);setErro(e instanceof Error?e.message:'Não foi possível abrir os dados.');}})
    .finally(()=>{if(ativo)setCarregando(false);});
  return ()=>{ativo=false;};
 },[]);
 async function carregarHistorico(){
   setErroAcessos('');
   try{const resposta=await api<{acessos:Acesso[]}>('/acessos','GET');setAcessos(resposta.acessos);}
   catch(e){setErroAcessos(e instanceof Error?e.message:'Não foi possível carregar o histórico.');}
 }
 async function salvar(e:FormEvent){
  e.preventDefault();if(ocupado||!consentiu||indisponivel)return;
  setErro('');setAviso('');setOcupado(true);
  try{
   await api('','PATCH',{dados,consentimento:true,compartilharComEquipe:compartilhar});
   setExiste(true);setCompartilhamentoAtivo(compartilhar);
   setAviso(compartilhar?'Informações salvas. O acesso pela equipe responsável está autorizado para eventos em que você estiver inscrito.':'Informações salvas. A equipe do evento NÃO poderá consultar seus dados de saúde.');
  }catch(e){setErro(e instanceof Error?e.message:'Falha ao salvar.');}
  finally{setOcupado(false);}
 }
 async function revogar(){
  if(ocupado||!window.confirm('Retirar o acesso das equipes de eventos? Seus dados continuarão guardados apenas para você.'))return;
  setErro('');setAviso('');setOcupado(true);
  try{
   await api('/compartilhamento','DELETE');
   setCompartilhar(false);setCompartilhamentoAtivo(false);
   setAviso('Autorização retirada. As equipes não têm mais permissão para consultar esses dados.');
  }catch(e){setErro(e instanceof Error?e.message:'Não foi possível retirar a autorização.');}
  finally{setOcupado(false);}
 }
 async function excluir(){
  if(ocupado||!window.confirm('Excluir seus dados de saúde e retirar o compartilhamento? Esta ação não pode ser desfeita.'))return;
  setErro('');setAviso('');setOcupado(true);
  try{
   await api('','DELETE');setDados({...vazio});setExiste(false);setConsentiu(false);
   setCompartilhar(false);setCompartilhamentoAtivo(false);setAviso('Dados excluídos da área ativa.');
  }catch(e){setErro(e instanceof Error?e.message:'Não foi possível excluir.');}
  finally{setOcupado(false);}
 }
 return <section className="cf-pessoa-cartao cf-saude" aria-label="Saúde e emergência">
   <h3>Saúde e emergência</h3>
   <p>Preenchimento <strong>opcional</strong>. Não é necessário para criar conta ou se inscrever. Esta versão permite o registro somente a maiores de 18 anos com nascimento cadastrado; menores precisarão de autorização verificada do responsável legal.</p>
   <p className="cf-saude-privacidade"><strong>Quem poderá ver?</strong> Por padrão, somente você. Se autorizar abaixo, um administrador ou coordenador designado ao evento poderá consultar as orientações de cuidado quando você estiver inscrito. Os acessos ficam registrados e são limitados ao período do evento e até 30 dias depois. Não use este formulário para emergências imediatas.</p>
   {erro&&<p className="cf-pessoa-erro" role="alert">{erro}</p>}
   {aviso&&<p className="cf-pessoa-aviso" role="status">{aviso}</p>}
   {carregando?<p>Carregando...</p>:indisponivel?<p>O formulário está indisponível até a API e o armazenamento protegido estarem configurados. Nenhum dado foi enviado.</p>:
   <form onSubmit={e=>void salvar(e)} className="cf-saude-form">
     <fieldset className="cf-cuidados-grupo">
       <legend>Você precisa de apoio durante os eventos?</legend>
       <label className="cf-saude-consentimento">
         <input type="checkbox" checked={dados.apoioEspecial} onChange={e=>setDados(x=>({...x,apoioEspecial:e.target.checked}))}/>
         <span><strong>Sim, quero que a organização saiba que preciso de atenção especial.</strong> Este aviso só aparecerá à equipe quando eu autorizar o compartilhamento abaixo e estiver inscrito no evento.</span>
       </label>
     </fieldset>
     {campos.map(c=><label key={c.chave} className="cf-saude-campo">
       <strong>{c.rotulo}</strong>
       {c.linha?<textarea rows={3} maxLength={500} value={dados[c.chave]}
         onChange={e=>setDados(d=>({...d,[c.chave]:e.target.value}))}/>:
         <input maxLength={160} value={dados[c.chave]} onChange={e=>setDados(d=>({...d,[c.chave]:e.target.value}))}/>}
       <small>{c.ajuda}</small>
     </label>)}
     <fieldset className="cf-cuidados-grupo">
       <legend>Autorizações de privacidade</legend>
       <label className="cf-saude-consentimento"><input type="checkbox" checked={consentiu} onChange={e=>setConsentiu(e.target.checked)}/>
         <span>Autorizo o armazenamento criptografado dos dados opcionais acima para cuidados nos eventos. Posso editar ou excluí-los.</span></label>
       <label className="cf-saude-consentimento"><input type="checkbox" checked={compartilhar} onChange={e=>setCompartilhar(e.target.checked)}/>
         <span><strong>Autorização separada:</strong> permito que administradores e coordenadores atribuídos aos eventos em que eu estiver inscrito consultem estas informações apenas para planejar apoio e responder a situações de cuidado. O acesso é registrado. Posso retirar esta autorização a qualquer momento.</span></label>
     </fieldset>
     {existe&&<p className="cf-pessoa-nota">Para retirar a autorização de uma equipe imediatamente, use o botão próprio. Desmarcar a opção sem salvar não muda as permissões atuais.</p>}
     <div className="cf-saude-acoes">
       <button type="submit" className="cf-pessoa-principal" disabled={ocupado||!consentiu}>{ocupado?'Salvando...':'Salvar minhas informações'}</button>
       {compartilhamentoAtivo&&<button type="button" className="cf-pessoa-secundario" disabled={ocupado} onClick={()=>void revogar()}>Retirar acesso da equipe</button>}
       {existe&&<button type="button" className="cf-pessoa-secundario" disabled={ocupado} onClick={()=>void excluir()}>Excluir meus dados de saúde</button>}
     </div>
   </form>}
   {!indisponivel&&!carregando&&<details className="cf-saude-historico">
     <summary>Quem consultou meus cuidados?</summary>
     <p>Você pode conferir os acessos feitos a partir desta atualização. O registro não apresenta seus dados médicos.</p>
     <button type="button" onClick={()=>void carregarHistorico()}>Consultar histórico de acessos</button>
     {erroAcessos&&<p role="alert">{erroAcessos}</p>}
     {acessos&&<div role="status">{acessos.length===0?<p>Nenhum acesso registrado nesta etapa.</p>:
       <ul>{acessos.map((a,i)=><li key={i}>{new Date(a.realizado_em).toLocaleString('pt-BR')} — {a.evento_nome??'Evento não disponível'}</li>)}</ul>}</div>}
   </details>}
 </section>;
}
