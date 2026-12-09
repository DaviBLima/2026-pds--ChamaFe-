import {useEffect,useState,type FormEvent} from 'react';
import './PortalAcesso.css';
type Area={id:number;nome:string};type Conta={id:number;email:string;papel:string;ativo:boolean};type Atribuicao={usuario_id:number;email:string;area_id:number;area:string};
async function api<T>(rota:string,metodo:'GET'|'POST'|'DELETE'='GET',body?:unknown):Promise<T>{
 const r=await fetch('/api'+rota,{method:metodo,credentials:'include',headers:metodo==='GET'?undefined:{'Content-Type':'application/json','X-ChamaFe-Request':'1'},body:body===undefined?undefined:JSON.stringify(body)});
 const j=await r.json().catch(()=>null) as {message?:string}|null;if(!r.ok)throw new Error(j?.message??`HTTP ${r.status}`);return j as T;
}
export default function CoordenacoesAreas(){
 const [areas,setAreas]=useState<Area[]>([]);const [contas,setContas]=useState<Conta[]>([]);const [atrib,setAtrib]=useState<Atribuicao[]>([]);
 const [usuarioId,setUsuarioId]=useState('');const [areaId,setAreaId]=useState('');const [erro,setErro]=useState('');const [aviso,setAviso]=useState('');const [ocupado,setOcupado]=useState(false);
 async function carregar(){const [a,c,v]=await Promise.all([api<Area[]>('/evolucao/areas'),api<Conta[]>('/admin/usuarios'),api<Atribuicao[]>('/evolucao/areas-coordenadas')]);setAreas(a);setContas(c);setAtrib(v);}
 useEffect(()=>{void carregar().catch(e=>setErro(e.message));},[]);
 async function adicionar(e:FormEvent){e.preventDefault();setOcupado(true);setErro('');setAviso('');try{await api('/evolucao/areas-coordenadas','POST',{usuarioId:Number(usuarioId),areaId:Number(areaId)});await carregar();setAviso('Coordenação de área vinculada.');}catch(e){setErro(e instanceof Error?e.message:'Erro ao vincular');}finally{setOcupado(false);}}
 async function remover(v:Atribuicao){if(!window.confirm(`Revogar coordenação de ${v.area} para ${v.email}?`))return;setOcupado(true);setErro('');try{await api(`/evolucao/areas-coordenadas/${v.usuario_id}/${v.area_id}`,'DELETE');await carregar();setAviso('Vínculo revogado.');}catch(e){setErro(e instanceof Error?e.message:'Erro ao revogar');}finally{setOcupado(false);}}
 return <section className="cf-acesso-cartao"><h3>Coordenadores Gerais por área</h3>
  <p>Escolha contas com papel Coordenador e atribua uma área. Isso não concede automaticamente acesso irrestrito a eventos nem a dados médicos.</p>
  {erro&&<p role="alert" className="cf-acesso-erro">{erro}</p>}{aviso&&<p role="status" className="cf-acesso-aviso">{aviso}</p>}
  <form onSubmit={e=>void adicionar(e)}>
   <label>Coordenador<select required value={usuarioId} onChange={e=>setUsuarioId(e.target.value)}><option value="">Selecione</option>{contas.filter(c=>c.papel==='COORDENADOR'&&c.ativo).map(c=><option key={c.id} value={c.id}>{c.email}</option>)}</select></label>
   <label>Área<select required value={areaId} onChange={e=>setAreaId(e.target.value)}><option value="">Selecione</option>{areas.map(a=><option key={a.id} value={a.id}>{a.nome}</option>)}</select></label>
   <button disabled={ocupado}>Atribuir coordenação geral</button>
  </form>
  <div className="cf-acesso-tabela"><table><thead><tr><th>Coordenador</th><th>Área</th><th>Ação</th></tr></thead><tbody>{atrib.map(v=><tr key={`${v.usuario_id}-${v.area_id}`}><td>{v.email}</td><td>{v.area}</td><td><button type="button" disabled={ocupado} onClick={()=>void remover(v)}>Revogar</button></td></tr>)}</tbody></table></div>
 </section>;
}
