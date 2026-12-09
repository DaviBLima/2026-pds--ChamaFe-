import {useEffect,useState} from 'react';
import './GestaoComplementar.css';
type Evento={id:number;nome:string;tipo_evento:string;data_inicio:string;data_fim:string;status:string};
type Inscrito={campista_id:number;nome:string;status_inscricao:string;presenca:string|null;area:string|null;segunda_area:string|null;ano_referencia:number|null};
async function req<T>(url:string,metodo:'GET'|'POST'='GET',corpo?:unknown):Promise<T>{
 const r=await fetch('/api'+url,{method:metodo,credentials:'include',headers:metodo==='POST'?{'Content-Type':'application/json','X-ChamaFe-Request':'1'}:undefined,body:corpo===undefined?undefined:JSON.stringify(corpo)});
 const json=await r.json().catch(()=>null) as {message?:string|string[]} | null;
 if(!r.ok)throw new Error(Array.isArray(json?.message)?json.message.join('; '):String(json?.message??`HTTP ${r.status}`));
 return json as T;
}
export default function ReciclagemBanco(){
 const [eventos,setEventos]=useState<Evento[]>([]); const [eventoId,setEventoId]=useState(0);
 const [inscritos,setInscritos]=useState<Inscrito[]>([]); const [erro,setErro]=useState('');const [aviso,setAviso]=useState('');const [ocupado,setOcupado]=useState(false);
 useEffect(()=>{void req<Evento[]>('/cadastro/eventos?limite=200').then(x=>{
   const recicl=x.filter(e=>e.tipo_evento.toLocaleLowerCase('pt-BR')==='reciclagem');setEventos(recicl);setEventoId(v=>v||recicl[0]?.id||0);
 }).catch(e=>setErro(e.message));},[]);
 async function atualizar(id:number){
   if(!id){setInscritos([]);return;}
   setInscritos(await req<Inscrito[]>(`/evolucao/reciclagem/inscritos?eventoId=${id}`));
 }
 useEffect(()=>{void atualizar(eventoId).catch(e=>setErro(e.message));},[eventoId]);
 async function registrar(c:Inscrito,situacao:'Compareceu'|'Faltou'){
   if(!window.confirm(`Registrar ${situacao} para ${c.nome}? Depois será necessária uma correção auditada.`))return;
   setOcupado(true);setErro('');setAviso('');try{
    await req('/evolucao/reciclagem/presenca','POST',{campistaId:c.campista_id,situacao});
    await atualizar(eventoId);setAviso('Presença registrada e conferida no banco.');
   }catch(e){setErro(e instanceof Error?e.message:'Falha ao registrar');}finally{setOcupado(false);}
 }
 const evento=eventos.find(e=>e.id===eventoId);
 return <main className="cf-modulos cf-acesso-conteudo">
  <h2>Reciclagem anual — registros do PostgreSQL</h2>
  <p>Reciclagem é um evento com categoria própria. Crie-o em Cadastros no banco → Eventos; os participantes se inscrevem pelo portal e escolhem a área desejada para o próximo ano.</p>
  {erro&&<p role="alert" className="cf-modulos-erro">{erro}</p>}{aviso&&<p role="status" className="cf-modulos-aviso">{aviso}</p>}
  <label>Evento de reciclagem<select value={eventoId} onChange={e=>setEventoId(Number(e.target.value))}>
    {eventos.length===0&&<option value={0}>Nenhuma reciclagem cadastrada</option>}
    {eventos.map(e=><option key={e.id} value={e.id}>{e.nome} — {e.status}</option>)}
  </select></label>
  <button type="button" disabled={!eventoId||ocupado} onClick={()=>void atualizar(eventoId).catch(e=>setErro(e.message))}>Atualizar lista</button>
  {evento&&<p>Inscritos: {inscritos.length} · Presenças registradas: {inscritos.filter(i=>i.presenca==='Compareceu').length}. A presença não é confirmada automaticamente pela inscrição.</p>}
  <div className="cf-modulos-tabela"><table><thead><tr><th>Participante</th><th>Inscrição</th><th>Preferência</th><th>Segunda opção</th><th>Ano desejado</th><th>Presença</th><th>Ações</th></tr></thead><tbody>
   {inscritos.map(i=><tr key={i.campista_id}><td>{i.nome}</td><td>{i.status_inscricao}</td><td>{i.area??'—'}</td><td>{i.segunda_area??'—'}</td><td>{i.ano_referencia??'—'}</td><td>{i.presenca??'Não confirmada'}</td><td>
    {evento?.status==='Encerrado'&&!i.presenca?<>
     <button disabled={ocupado} type="button" onClick={()=>void registrar(i,'Compareceu')}>Compareceu</button>
     <button disabled={ocupado} type="button" onClick={()=>void registrar(i,'Faltou')}>Faltou</button></>: '—'}
   </td></tr>)}
  </tbody></table></div>
  <p>Presenças só podem ser registradas após o evento encerrado e com data final anterior à data atual. Pessoas em lista de espera também aparecem para conferência administrativa.</p>
 </main>;
}
