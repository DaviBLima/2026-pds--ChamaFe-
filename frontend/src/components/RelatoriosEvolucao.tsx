import {useEffect,useState} from 'react';
import './GestaoComplementar.css';
type Participacao={evento_id:number;evento:string;nome:string;papel:string;equipe:string|null;resultado:string};
type Preferencia={evento_id:number;evento:string;nome:string;area:string;segunda_area:string|null;ano_referencia:number;presenca:string|null};
function seguroCSV(x:unknown):string{let s=String(x??''); if(/^[\s\t\r\n]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function csv(nome:string,cabecalho:string[],linhas:unknown[][]){
 const texto='\uFEFF'+[cabecalho,...linhas].map(x=>x.map(seguroCSV).join(';')).join('\r\n');
 const url=URL.createObjectURL(new Blob([texto],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=nome;a.click();URL.revokeObjectURL(url);
}
async function buscar<T>(rota:string):Promise<T>{const r=await fetch('/api'+rota,{credentials:'include'});const j=await r.json().catch(()=>null) as {message?:string}|null;if(!r.ok)throw new Error(j?.message??`HTTP ${r.status}`);return j as T;}
export default function RelatoriosEvolucao(){
 const [participacoes,setParticipacoes]=useState<Participacao[]>([]);const [preferencias,setPreferencias]=useState<Preferencia[]>([]);
 const [erro,setErro]=useState('');const [filtro,setFiltro]=useState('');const [carregando,setCarregando]=useState(false);
 async function carregar(){setCarregando(true);setErro('');try{const [p,r]=await Promise.all([buscar<Participacao[]>('/evolucao/relatorios/participacoes'),buscar<Preferencia[]>('/evolucao/relatorios/preferencias')]);setParticipacoes(p);setPreferencias(r);}catch(e){setErro(e instanceof Error?e.message:'Erro de relatório');}finally{setCarregando(false);}}
 useEffect(()=>{void carregar();},[]);
 const busca=filtro.toLocaleLowerCase('pt-BR');
 const visiveis=participacoes.filter(x=>`${x.evento} ${x.nome} ${x.papel} ${x.equipe??''}`.toLocaleLowerCase('pt-BR').includes(busca));
 const preferenciasVisiveis=preferencias.filter(x=>`${x.evento} ${x.nome} ${x.area} ${x.segunda_area??''}`.toLocaleLowerCase('pt-BR').includes(busca));
 return <section><h3>Relatórios de participação e preferências</h3>
  <p>Uma pessoa pode aparecer como campista e servo em um mesmo evento. "Sem presença confirmada" não significa ausência comprovada. A API aplica o escopo de acesso.</p>
  {erro&&<p role="alert" className="cf-modulos-erro">{erro}</p>}
  <label>Buscar por nome, evento ou equipe<input value={filtro} onChange={e=>setFiltro(e.target.value)} placeholder="Filtrar relatórios"/></label>
  <button type="button" disabled={carregando} onClick={()=>void carregar()}>{carregando?'Atualizando...':'Atualizar relatórios'}</button>
  <h4>Participações ({visiveis.length})</h4>
  <button disabled={!visiveis.length} type="button" onClick={()=>csv('chamafe-participacoes.csv',['Evento','Pessoa','Papel','Equipe','Resultado'],visiveis.map(x=>[x.evento,x.nome,x.papel,x.equipe??'',x.resultado]))}>Exportar participações (CSV)</button>
  <div className="cf-modulos-tabela"><table><thead><tr><th>Evento</th><th>Pessoa</th><th>Participação</th><th>Equipe</th><th>Confirmação</th></tr></thead><tbody>{visiveis.map((x,i)=><tr key={`${x.evento_id}-${x.papel}-${i}`}><td>{x.evento}</td><td>{x.nome}</td><td>{x.papel}</td><td>{x.equipe??'—'}</td><td>{x.resultado}</td></tr>)}</tbody></table></div>
  <h4>Reciclagem — onde deseja servir ({preferenciasVisiveis.length})</h4>
  <p>As preferências não atribuem automaticamente uma equipe.</p>
  <button disabled={!preferenciasVisiveis.length} type="button" onClick={()=>csv('chamafe-preferencias.csv',['Reciclagem','Pessoa','1ª área','2ª área','Ano','Presença'],preferenciasVisiveis.map(x=>[x.evento,x.nome,x.area,x.segunda_area??'',x.ano_referencia,x.presenca??'Não confirmada']))}>Exportar preferências (CSV)</button>
  <div className="cf-modulos-tabela"><table><thead><tr><th>Evento</th><th>Pessoa</th><th>Área preferida</th><th>Alternativa</th><th>Ano</th><th>Presença</th></tr></thead><tbody>{preferenciasVisiveis.map((x,i)=><tr key={`${x.evento_id}-${i}`}><td>{x.evento}</td><td>{x.nome}</td><td>{x.area}</td><td>{x.segunda_area??'—'}</td><td>{x.ano_referencia}</td><td>{x.presenca??'Não confirmada'}</td></tr>)}</tbody></table></div>
  {participacoes.length>=3000&&<p>Atenção: relatório limitado a 3.000 linhas. Refine os relatórios antes de considerá-los completos.</p>}
 </section>;
}
