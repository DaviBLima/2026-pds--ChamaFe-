import RelatoriosEvolucao from './RelatoriosEvolucao';
import AvisosCuidadoEventos from './AvisosCuidadoEventos'; // CHAMAFE_CUIDADOS_30
import { useCallback, useEffect, useState } from 'react';
import './GestaoComplementar.css';

type Papel = 'ADMIN_GERAL' | 'COORDENADOR';
type Aba = 'campistas' | 'celulas' | 'materiais' | 'relatorios';
type Pessoa = { id:number; nome:string };
type Evento = { id:number;nome:string;status:string;limite_participantes:number;data_inicio:string };
type Campista = { id:number;pessoa_id:number;nome:string;responsavel:string;status_inscricao:string;presenca:string|null };
type Celula = {id:number;nome:string;lider:string;supervisor:string;regiao:string;status:string;ativos:number};
type Membro = {id:number;pessoa_id:number;nome:string;status:string;data_entrada:string;data_saida:string|null};
type Material = {id:number;nome:string;categoria:string;unidade:string;saldo:string;estoque_minimo:string};
type Movimento = {id:number;tipo:string;quantidade:string;data:string;observacao:string};
type Linha = {evento_id:number;nome:string;data_inicio:string;status:string;tipo_evento:string;inscritos:number;aprovados:number;espera:number;escalados:number;trabalharam:number;campistas_presentes:number};
type PendenciaPresenca = {
 evento_id:number;nome:string;data_fim:string;escalados:number;registrados:number;
 pendentes:number;trabalharam:number;apontamentos_sem_escala:number;
 servos_com_apontamentos_duplicados:number;
};
type Resumo = {totais:{eventos:number;inscritos:number;aprovados:number;espera:number;escalados:number;trabalharam:number};escopo:string;observacao:string};
type InscritoRelatorio28 = { id:number; nome:string; status_inscricao:string; criado_em:string }; // CHAMAFE_RELATORIOS_28
const API='/api';
const vazioCelula=()=>({nome:'',lider:'',supervisor:'',regiao:'',status:'Ativa'});
const vazioMaterial=()=>({nome:'',categoria:'',unidade:'un',estoqueMinimo:'0'});
const hoje=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const dataBR=(s:string|null|undefined)=>s?`${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)}`:'—';
async function api<T>(rota:string,metodo:'GET'|'POST'|'PATCH'|'DELETE'='GET',body?:unknown):Promise<T>{
 const resposta=await fetch(API+rota,{method:metodo,credentials:'include',
  headers:metodo==='GET'?undefined:{'Content-Type':'application/json','X-ChamaFe-Request':'1'},
  body:body===undefined?undefined:JSON.stringify(body)});
 const dados:unknown=await resposta.json().catch(()=>null);
 if(!resposta.ok){const msg=dados&&typeof dados==='object'&&'message'in dados?(dados as {message:string|string[]}).message:`HTTP ${resposta.status}`;
  throw new Error(Array.isArray(msg)?msg.join('; '):String(msg));}
 return dados as T;
}
function csvValor(v:unknown):string{
 let s=String(v??'');
 // Proteção contra interpretação de fórmula em planilhas.
 if (/^[\s\t\r\n]*[=+@-]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function baixarCSV(linhas:Linha[]){
 const colunas=['Evento','Categoria','Data','Situação','Inscritos','Aprovados','Espera','Escalados','Trabalharam','Campistas presentes'];
 const linhasCSV=[colunas,...linhas.map(x=>[x.nome,x.tipo_evento,dataBR(x.data_inicio),x.status,x.inscritos,x.aprovados,x.espera,x.escalados,x.trabalharam,x.campistas_presentes])];
 const blob=new Blob(['\uFEFF'+linhasCSV.map(l=>l.map(csvValor).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='chamafe-relatorio-eventos.csv';a.click();URL.revokeObjectURL(url);
}

export default function GestaoComplementar({papel,abaInicial='relatorios'}:{papel:Papel;abaInicial?:Aba}){
 const admin=papel==='ADMIN_GERAL';
 const [aba,setAba]=useState<Aba>(abaInicial);
 useEffect(()=>{ setAba(abaInicial); },[abaInicial]);
 const [erro,setErro]=useState('');const [aviso,setAviso]=useState('');const [ocupado,setOcupado]=useState(false);
 const [pessoas,setPessoas]=useState<Pessoa[]>([]);const [eventos,setEventos]=useState<Evento[]>([]);
 const [campistas,setCampistas]=useState<Campista[]>([]);const [eventoId,setEventoId]=useState(0);
 const [campPessoa,setCampPessoa]=useState('');const [campStatus,setCampStatus]=useState('Lista de espera');const [campResp,setCampResp]=useState('');
 const [celulas,setCelulas]=useState<Celula[]>([]);const [celulaId,setCelulaId]=useState(0);const [membros,setMembros]=useState<Membro[]>([]);
 const [celForm,setCelForm]=useState(vazioCelula);const [celEdit,setCelEdit]=useState<number|null>(null);
 const [membroPessoa,setMembroPessoa]=useState('');const [entrada,setEntrada]=useState(hoje);
 const [materiais,setMateriais]=useState<Material[]>([]);const [materialId,setMaterialId]=useState(0);const [movimentos,setMovimentos]=useState<Movimento[]>([]);
 const [matForm,setMatForm]=useState(vazioMaterial);const [matEdit,setMatEdit]=useState<number|null>(null);
 const [movTipo,setMovTipo]=useState('Entrada');const [movQtd,setMovQtd]=useState('1');const [movData,setMovData]=useState(hoje);const [movObs,setMovObs]=useState('');
 const [linhas,setLinhas]=useState<Linha[]>([]);const [resumo,setResumo]=useState<Resumo|null>(null);
 const [eventoDetalhes28,setEventoDetalhes28]=useState<number|null>(null);
 const [inscritos28,setInscritos28]=useState<InscritoRelatorio28[]>([]);
 const [carregandoInscritos28,setCarregandoInscritos28]=useState(false);
 const [atualizando28,setAtualizando28]=useState(false);
 const [ultimaAtualizacao28,setUltimaAtualizacao28]=useState('');
 const [pendenciasPresenca,setPendenciasPresenca]=useState<PendenciaPresenca[]>([]);
 const [erroPendencias,setErroPendencias]=useState('');
 const carregar=useCallback(async()=>{
  const [r,s]=await Promise.all([api<Linha[]>('/gestao/relatorios/eventos'),api<Resumo>('/gestao/relatorios/resumo')]);
  setLinhas(r);setResumo(s);setUltimaAtualizacao28(new Date().toLocaleString('pt-BR'));
  // Falha neste painel nao impede a consulta dos relatorios principais.
  try{
   setPendenciasPresenca(await api<PendenciaPresenca[]>('/gestao/relatorios/pendencias-presenca'));
   setErroPendencias('');
  }catch(e){
   setPendenciasPresenca([]);
   setErroPendencias(e instanceof Error?e.message:'Consulta de pendencias indisponivel');
  }
  if(admin){const [p,e,c,m]=await Promise.all([
   api<Pessoa[]>('/gestao/pessoas'),api<Evento[]>('/gestao/eventos'),api<Celula[]>('/gestao/celulas'),api<Material[]>('/gestao/materiais'),
  ]);setPessoas(p);setEventos(e);setCelulas(c);setMateriais(m);
   setEventoId(x=>x||e[0]?.id||0);setCelulaId(x=>x||c[0]?.id||0);setMaterialId(x=>x||m[0]?.id||0);
  }
 },[admin]);
 useEffect(()=>{void carregar().catch(e=>setErro(e instanceof Error?e.message:'Falha ao carregar dados'));},[carregar]);
 useEffect(()=>{if(!admin||!eventoId)return;void api<Campista[]>(`/gestao/campistas?eventoId=${eventoId}`).then(setCampistas).catch(e=>setErro(String(e)));},[admin,eventoId]);
 useEffect(()=>{if(!admin||!celulaId)return;void api<Membro[]>(`/gestao/celulas/${celulaId}/membros`).then(setMembros).catch(e=>setErro(String(e)));},[admin,celulaId]);
 useEffect(()=>{if(!admin||!materialId)return;void api<Movimento[]>(`/gestao/materiais/${materialId}/movimentacoes`).then(setMovimentos).catch(e=>setErro(String(e)));},[admin,materialId]);
 async function atualizarListas(){
  await carregar();
  if(admin&&eventoId)setCampistas(await api<Campista[]>(`/gestao/campistas?eventoId=${eventoId}`));
  if(admin&&celulaId)setMembros(await api<Membro[]>(`/gestao/celulas/${celulaId}/membros`));
  if(admin&&materialId)setMovimentos(await api<Movimento[]>(`/gestao/materiais/${materialId}/movimentacoes`));
 }
 async function operar(fn:()=>Promise<unknown>,mensagem:string,apos?:()=>void){
  setErro('');setAviso('');setOcupado(true);
  try{await fn();await atualizarListas();apos?.();setAviso(mensagem);}catch(e){setErro(e instanceof Error?e.message:'Operação não realizada');}
  finally{setOcupado(false);}
 }

 // CHAMAFE_RELATORIOS_28: atualização explícita, inclusive se o relatório ficou aberto
 async function atualizarInscricoes28() {
  if (atualizando28) return;
  setAtualizando28(true);setErro('');setAviso('');
  try {
   const [r,s]=await Promise.all([api<Linha[]>('/gestao/relatorios/eventos'),api<Resumo>('/gestao/relatorios/resumo')]);
   setLinhas(r);setResumo(s);
   if(eventoDetalhes28!==null){
    const lista=await api<InscritoRelatorio28[]>(`/gestao/relatorios/eventos/${eventoDetalhes28}/inscricoes`);
    setInscritos28(lista);
   }
   setUltimaAtualizacao28(new Date().toLocaleString('pt-BR'));
   setAviso('Inscrições e relatório atualizados.');
  }catch(e){setErro(e instanceof Error?e.message:'Não foi possível atualizar o relatório.');}
  finally{setAtualizando28(false);}
 }
 async function mostrarInscritos28(eventoId:number) {
  if(eventoDetalhes28===eventoId){setEventoDetalhes28(null);setInscritos28([]);return;}
  setEventoDetalhes28(eventoId);setInscritos28([]);setCarregandoInscritos28(true);setErro('');
  try {
   const lista=await api<InscritoRelatorio28[]>(`/gestao/relatorios/eventos/${eventoId}/inscricoes`);
   setInscritos28(lista);
  }catch(e){setErro(e instanceof Error?e.message:'Não foi possível consultar os inscritos.');}
  finally{setCarregandoInscritos28(false);}
 }
 const evento=eventos.find(e=>e.id===eventoId);
 const cel=celulas.find(c=>c.id===celulaId);
 const mat=materiais.find(m=>m.id===materialId);
 function confirmar(msg:string){return window.confirm(msg);}
 return <main className="cf-modulos cf-acesso-conteudo">
  <h2>Gestão operacional e relatórios</h2>
  <p>Dados consultados no PostgreSQL. As permissões são aplicadas na API; os relatórios gerais não exibem dados médicos. A área restrita de cuidados exige autorização e registra o acesso.</p>
  <nav className="cf-modulos-abas" aria-label="Módulos operacionais">
    {admin&&<><button type="button" aria-current={aba==='campistas'?'page':undefined} onClick={()=>setAba('campistas')}>Campistas</button>
    <button type="button" aria-current={aba==='celulas'?'page':undefined} onClick={()=>setAba('celulas')}>Células</button>
    <button type="button" aria-current={aba==='materiais'?'page':undefined} onClick={()=>setAba('materiais')}>Materiais</button></>}
    <button type="button" aria-current={aba==='relatorios'?'page':undefined} onClick={()=>setAba('relatorios')}>Relatórios</button>
  </nav>
  {erro&&<p role="alert" className="cf-modulos-erro">{erro}</p>}
  {aviso&&<p role="status" className="cf-modulos-aviso">{aviso}</p>}
  {admin&&aba==='campistas'&&<section>
    <h3>Inscrições de campistas</h3><p>Novas inscrições somente em eventos com inscrições abertas. O limite de aprovados é validado no banco. Histórico de saúde não é exibido.</p>
    <label className="cf-modulos-largura">Evento
      <select value={eventoId} onChange={e=>setEventoId(Number(e.target.value))}>
        {eventos.length===0&&<option value={0}>Nenhum evento</option>}
        {eventos.map(e=><option key={e.id} value={e.id}>{e.nome} — {e.status} ({dataBR(e.data_inicio)})</option>)}
      </select></label>
    {evento&&<p>Limite de aprovados: {evento.limite_participantes===0?'Sem limite':evento.limite_participantes}</p>}
    <form className="cf-modulos-form" onSubmit={e=>{e.preventDefault();void operar(()=>api('/gestao/campistas','POST',{eventoId,pessoaId:Number(campPessoa),responsavel:campResp,status:campStatus}),'Inscrição registrada.',()=>{setCampPessoa('');setCampResp('');});}}>
      <label>Pessoa<select required value={campPessoa} onChange={e=>setCampPessoa(e.target.value)}><option value="">Selecione</option>{pessoas.map(p=><option value={p.id} key={p.id}>{p.nome}</option>)}</select></label>
      <label>Status<select value={campStatus} onChange={e=>setCampStatus(e.target.value)}><option>Aprovado</option><option>Lista de espera</option></select></label>
      <label>Responsável (opcional)<input maxLength={160} value={campResp} onChange={e=>setCampResp(e.target.value)}/></label>
      <button disabled={ocupado||!eventoId}>Inscrever campista</button>
    </form>
    <div className="cf-modulos-tabela"><table><thead><tr><th>Pessoa</th><th>Situação</th><th>Responsável</th><th>Presença</th><th>Ações</th></tr></thead><tbody>
      {campistas.map(c=><tr key={c.id}><td>{c.nome}</td><td>{c.status_inscricao}</td><td>{c.responsavel||'—'}</td><td>{c.presenca??'Não confirmada'}</td><td>
        <button type="button" disabled={ocupado} onClick={()=>void operar(()=>api(`/gestao/campistas/${c.id}`,'PATCH',{status:c.status_inscricao==='Aprovado'?'Lista de espera':'Aprovado'}),'Situação atualizada.')}>Alternar situação</button>
        {evento?.status==='Encerrado' && !c.presenca && <>
          <button type="button" disabled={ocupado} onClick={()=>{if(confirmar(`Confirmar presença de ${c.nome}?`))void operar(()=>api('/evolucao/campistas/presenca','POST',{campistaId:c.id,situacao:'Compareceu'}),'Presença registrada.');}}>Compareceu</button>
          <button type="button" disabled={ocupado} onClick={()=>{if(confirmar(`Registrar falta de ${c.nome}?`))void operar(()=>api('/evolucao/campistas/presenca','POST',{campistaId:c.id,situacao:'Faltou'}),'Falta registrada.');}}>Faltou</button>
        </>}
        <button type="button" disabled={ocupado} onClick={()=>{if(confirmar('Excluir esta inscrição?'))void operar(()=>api(`/gestao/campistas/${c.id}`,'DELETE'),'Inscrição excluída.');}}>Excluir</button>
      </td></tr>)}
    </tbody></table></div>
  </section>}
  {admin&&aba==='celulas'&&<section>
    <h3>Cadastro e acompanhamento de células</h3>
    <form className="cf-modulos-form" onSubmit={e=>{e.preventDefault();void operar(()=>api(celEdit===null?'/gestao/celulas':`/gestao/celulas/${celEdit}`,celEdit===null?'POST':'PATCH',celForm),celEdit===null?'Célula cadastrada.':'Célula atualizada.',()=>{setCelForm(vazioCelula());setCelEdit(null);});}}>
      <label>Nome<input required maxLength={160} minLength={2} value={celForm.nome} onChange={e=>setCelForm(x=>({...x,nome:e.target.value}))}/></label>
      <label>Líder<input maxLength={160} value={celForm.lider} onChange={e=>setCelForm(x=>({...x,lider:e.target.value}))}/></label>
      <label>Supervisor<input maxLength={160} value={celForm.supervisor} onChange={e=>setCelForm(x=>({...x,supervisor:e.target.value}))}/></label>
      <label>Região<input maxLength={100} value={celForm.regiao} onChange={e=>setCelForm(x=>({...x,regiao:e.target.value}))}/></label>
      <label>Status<select value={celForm.status} onChange={e=>setCelForm(x=>({...x,status:e.target.value}))}><option>Ativa</option><option>Inativa</option></select></label>
      <button disabled={ocupado}>{celEdit===null?'Criar célula':'Salvar edição'}</button>
      {celEdit!==null&&<button type="button" onClick={()=>{setCelEdit(null);setCelForm(vazioCelula());}}>Cancelar edição</button>}
    </form>
    <div className="cf-modulos-tabela"><table><thead><tr><th>Nome</th><th>Região</th><th>Status</th><th>Membros ativos</th><th>Ações</th></tr></thead><tbody>
      {celulas.map(c=><tr key={c.id}><td>{c.nome}</td><td>{c.regiao||'—'}</td><td>{c.status}</td><td>{c.ativos}</td><td>
        <button type="button" onClick={()=>{setCelEdit(c.id);setCelForm({nome:c.nome,lider:c.lider,supervisor:c.supervisor,regiao:c.regiao,status:c.status});}}>Editar</button>
        <button type="button" disabled={ocupado} onClick={()=>{if(confirmar('Excluir célula? A exclusão falha se houver histórico de membros.'))void operar(()=>api(`/gestao/celulas/${c.id}`,'DELETE'),'Célula excluída.');}}>Excluir</button>
      </td></tr>)}
    </tbody></table></div>
    <h3>Membros da célula</h3>
    <label className="cf-modulos-largura">Célula<select value={celulaId} onChange={e=>setCelulaId(Number(e.target.value))}>
      {celulas.length===0&&<option value={0}>Nenhuma célula</option>}{celulas.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
    </select></label>
    {cel&&<p>Situação: {cel.status} · Membros ativos: {cel.ativos}</p>}
    <form className="cf-modulos-form" onSubmit={e=>{e.preventDefault();void operar(()=>api('/gestao/membros-celula','POST',{celulaId,pessoaId:Number(membroPessoa),dataEntrada:entrada,eventoOrigemId:null}),'Pessoa vinculada à célula.',()=>setMembroPessoa(''));}}>
      <label>Pessoa<select required value={membroPessoa} onChange={e=>setMembroPessoa(e.target.value)}><option value="">Selecione</option>{pessoas.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      <label>Entrada<input required type="date" value={entrada} onChange={e=>setEntrada(e.target.value)}/></label>
      <button disabled={ocupado||!celulaId||cel?.status!=='Ativa'}>Adicionar membro</button>
    </form>
    <div className="cf-modulos-tabela"><table><thead><tr><th>Nome</th><th>Entrada</th><th>Situação</th><th>Ação</th></tr></thead><tbody>
      {membros.map(m=><tr key={m.id}><td>{m.nome}</td><td>{dataBR(m.data_entrada)}</td><td>{m.status}</td><td>
        {m.status==='Ativo'&&<button type="button" disabled={ocupado} onClick={()=>{if(confirmar('Encerrar o vínculo hoje?'))void operar(()=>api(`/gestao/membros-celula/${m.id}/encerrar`,'PATCH',{dataSaida:hoje()}),'Vínculo encerrado.');}}>Registrar saída</button>}
      </td></tr>)}
    </tbody></table></div>
  </section>}
  {admin&&aba==='materiais'&&<section>
    <h3>Estoque de materiais</h3><p>Entradas e saídas ficam registradas no banco. Saldo negativo é bloqueado. Correções de estoque exigem nova movimentação.</p>
    <form className="cf-modulos-form" onSubmit={e=>{e.preventDefault();void operar(()=>api(matEdit===null?'/gestao/materiais':`/gestao/materiais/${matEdit}`,matEdit===null?'POST':'PATCH',matForm),matEdit===null?'Material criado.':'Material atualizado.',()=>{setMatEdit(null);setMatForm(vazioMaterial());});}}>
      <label>Material<input required minLength={2} maxLength={160} value={matForm.nome} onChange={e=>setMatForm(x=>({...x,nome:e.target.value}))}/></label>
      <label>Categoria<input required maxLength={100} value={matForm.categoria} onChange={e=>setMatForm(x=>({...x,categoria:e.target.value}))}/></label>
      <label>Unidade<input required maxLength={40} value={matForm.unidade} onChange={e=>setMatForm(x=>({...x,unidade:e.target.value}))}/></label>
      <label>Estoque mínimo<input required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={matForm.estoqueMinimo} onChange={e=>setMatForm(x=>({...x,estoqueMinimo:e.target.value.replace(',','.')}))}/></label>
      <button disabled={ocupado}>{matEdit===null?'Cadastrar material':'Salvar edição'}</button>
      {matEdit!==null&&<button type="button" onClick={()=>{setMatEdit(null);setMatForm(vazioMaterial());}}>Cancelar edição</button>}
    </form>
    <div className="cf-modulos-tabela"><table><thead><tr><th>Material</th><th>Saldo</th><th>Mínimo</th><th>Unidade</th><th>Ações</th></tr></thead><tbody>
      {materiais.map(m=><tr key={m.id}><td>{m.nome}</td><td><strong>{m.saldo}</strong> {Number(m.saldo)<Number(m.estoque_minimo)?' (baixo)':''}</td><td>{m.estoque_minimo}</td><td>{m.unidade}</td><td>
        <button type="button" onClick={()=>{setMatEdit(m.id);setMatForm({nome:m.nome,categoria:m.categoria,unidade:m.unidade,estoqueMinimo:String(m.estoque_minimo)});}}>Editar</button>
        <button type="button" disabled={ocupado} onClick={()=>{if(confirmar('Excluir material sem movimentações?'))void operar(()=>api(`/gestao/materiais/${m.id}`,'DELETE'),'Material excluído.');}}>Excluir</button>
      </td></tr>)}
    </tbody></table></div>
    <h3>Registrar entrada ou saída</h3>
    <form className="cf-modulos-form" onSubmit={e=>{e.preventDefault();void operar(()=>api('/gestao/movimentacoes-material','POST',{materialId,tipo:movTipo,quantidade:movQtd,data:movData,observacao:movObs}),'Movimentação registrada.',()=>{setMovObs('');setMovQtd('1');});}}>
      <label>Material<select required value={materialId} onChange={e=>setMaterialId(Number(e.target.value))}>{materiais.length===0&&<option value={0}>Sem materiais</option>}{materiais.map(m=><option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
      <label>Tipo<select value={movTipo} onChange={e=>setMovTipo(e.target.value)}><option>Entrada</option><option>Saída</option></select></label>
      <label>Quantidade<input required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={movQtd} onChange={e=>setMovQtd(e.target.value.replace(',','.'))}/></label>
      <label>Data<input required type="date" max={hoje()} value={movData} onChange={e=>setMovData(e.target.value)}/></label>
      <label>Observação<input maxLength={300} value={movObs} onChange={e=>setMovObs(e.target.value)}/></label>
      <button disabled={ocupado||!materialId}>Registrar {movTipo.toLowerCase()}</button>
    </form>
    {mat&&<><h3>Últimas movimentações: {mat.nome}</h3><div className="cf-modulos-tabela"><table><thead><tr><th>Data</th><th>Tipo</th><th>Quantidade</th><th>Observação</th></tr></thead><tbody>
      {movimentos.map(m=><tr key={m.id}><td>{dataBR(m.data)}</td><td>{m.tipo}</td><td>{m.quantidade}</td><td>{m.observacao||'—'}</td></tr>)}
    </tbody></table></div></>}
  </section>}
  {aba==='relatorios'&&<section>
    <RelatoriosEvolucao />
    <AvisosCuidadoEventos />
    <h3>Relatório por evento</h3>
    <div className="cf-relatorio28-atualizar">
      <button type="button" disabled={atualizando28} onClick={()=>void atualizarInscricoes28()}>
        {atualizando28?'Atualizando...':'Atualizar inscrições e relatórios'}
      </button>
      {ultimaAtualizacao28&&<span role="status">Dados consultados em {ultimaAtualizacao28}</span>}
    </div>
    <p>Escopo: {admin?'todos os eventos':'somente os eventos atribuídos ao coordenador'}. Totais limitados aos registros consultados.</p>
    {resumo&&<div className="cf-modulos-indicadores">
      {Object.entries(resumo.totais).map(([chave,valor])=><div className="cf-modulos-indicador" key={chave}><strong>{valor}</strong><span>{({eventos:'Eventos',inscritos:'Inscritos',aprovados:'Aprovados',espera:'Em espera',escalados:'Escalados',trabalharam:'Trabalharam'} as Record<string,string>)[chave]||chave}</span></div>)}
    </div>}
    <h3>Pendencias de presenca em eventos encerrados</h3>
    <p>Apenas eventos encerrados e ja realizados. A API consulta ate 250 eventos recentes; valores representam somente essa amostra.</p>
    {erroPendencias&&<p role="alert" className="cf-modulos-erro">Nao foi possivel conferir presencas: {erroPendencias}. Reinicie o backend apos a atualizacao.</p>}
    {!erroPendencias&&pendenciasPresenca.filter(p=>p.pendentes>0||p.apontamentos_sem_escala>0||p.servos_com_apontamentos_duplicados>0).length===0&&
      <p>Nenhuma pendencia identificada nos eventos consultados.</p>}
    {!erroPendencias&&pendenciasPresenca.some(p=>p.pendentes>0||p.apontamentos_sem_escala>0||p.servos_com_apontamentos_duplicados>0)&&
      <div className="cf-modulos-tabela"><table><thead><tr>
        <th>Evento</th><th>Fim</th><th>Escalados</th><th>Com apontamento</th><th>Pendentes</th><th>Trabalharam</th><th>Sem escala</th><th>Duplicados</th>
      </tr></thead><tbody>{pendenciasPresenca
        .filter(p=>p.pendentes>0||p.apontamentos_sem_escala>0||p.servos_com_apontamentos_duplicados>0)
        .map(p=><tr key={p.evento_id}><td>{p.nome}</td><td>{dataBR(p.data_fim)}</td>
          <td>{p.escalados}</td><td>{p.registrados}</td><td><strong>{p.pendentes}</strong></td>
          <td>{p.trabalharam}</td><td>{p.apontamentos_sem_escala}</td>
          <td>{p.servos_com_apontamentos_duplicados}</td></tr>)}</tbody></table></div>}
    <button type="button" onClick={()=>baixarCSV(linhas)} disabled={linhas.length===0}>Exportar CSV dos eventos</button>
    <div className="cf-modulos-tabela"><table><thead><tr><th>Evento</th><th>Categoria</th><th>Data</th><th>Inscritos</th><th>Aprovados</th><th>Espera</th><th>Escalados</th><th>Trabalharam</th><th>Campistas presentes</th></tr></thead><tbody>
      {linhas.map(l=><tr key={l.evento_id}><td><div className="cf-relatorio28-evento"><strong>{l.nome}</strong>
          <button type="button" disabled={carregandoInscritos28} onClick={()=>void mostrarInscritos28(l.evento_id)}>
            {eventoDetalhes28===l.evento_id?'Ocultar participantes':'Ver participantes'}
          </button></div></td><td>{l.tipo_evento}</td><td>{dataBR(l.data_inicio)}</td><td>{l.inscritos}</td><td>{l.aprovados}</td><td>{l.espera}</td><td>{l.escalados}</td><td>{l.trabalharam}</td><td>{l.campistas_presentes}</td></tr>)}
    </tbody></table></div>
    {eventoDetalhes28!==null&&<section className="cf-relatorio28-participantes" aria-label="Participantes inscritos no evento">
      <h4>Inscrições: {linhas.find(l=>l.evento_id===eventoDetalhes28)?.nome||'Evento selecionado'}</h4>
      <p>Informações disponíveis ao coordenador deste evento: nome e situação da inscrição.</p>
      {carregandoInscritos28?<p>Consultando participantes...</p>:
        inscritos28.length===0?<p>Nenhuma inscrição encontrada neste evento. Confira se a inscrição foi feita no mesmo evento.</p>:
        <div className="cf-modulos-tabela"><table><thead><tr><th>Participante</th><th>Situação</th></tr></thead><tbody>
          {inscritos28.map(i=><tr key={i.id}><td>{i.nome}</td><td>{i.status_inscricao}</td></tr>)}
        </tbody></table></div>}
      {inscritos28.length===500&&<p>Exibindo no máximo 500 participantes nesta consulta.</p>}
    </section>}
    {resumo&&<small>{resumo.observacao}</small>}
  </section>}
  <p className="cf-modulos-nota">Ambiente de desenvolvimento: utilize dados fictícios até concluir a revisão de segurança, os testes de integração e as políticas de privacidade.</p>
 </main>;
}
