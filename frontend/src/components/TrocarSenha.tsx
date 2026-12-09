import { useState, type FormEvent } from 'react';
import './PortalPessoa.css';

export default function TrocarSenha({ onConcluido }: { onConcluido: () => void }) {
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetir, setRepetir] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro('');
    if (nova !== repetir) { setErro('As novas senhas não coincidem.'); return; }
    if (nova.length < 12) { setErro('A nova senha precisa ter pelo menos 12 caracteres.'); return; }
    setOcupado(true);
    try {
      const res = await fetch('/api/conta/senha', {
        method: 'PATCH', credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-ChamaFe-Request': '1' },
        body: JSON.stringify({ senhaAtual: atual, senhaNova: nova }),
      });
      const dados: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = dados && typeof dados === 'object' && 'message' in dados
          ? (dados as { message: string | string[] }).message : `HTTP ${res.status}`;
        throw new Error(Array.isArray(msg) ? msg.join('; ') : String(msg));
      }
      setAtual(''); setNova(''); setRepetir('');
      onConcluido();
      window.alert('Senha alterada. As outras sessões foram encerradas.');
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível alterar a senha'); }
    finally { setOcupado(false); }
  }

  return <main className="cf-pessoa cf-acesso-conteudo">
    <section className="cf-pessoa-cartao">
      <h2>Alterar minha senha</h2>
      <p>Disponível para Administrador Geral, Coordenador e Pessoa. Informe sua senha atual para confirmar a alteração.</p>
      {erro && <p role="alert" className="cf-pessoa-erro">{erro}</p>}
      <form className="cf-pessoa-form" onSubmit={enviar}>
        <label>Senha atual<input type="password" autoComplete="current-password" required
          value={atual} onChange={e => setAtual(e.target.value)} /></label>
        <label>Nova senha<input type="password" autoComplete="new-password" minLength={12} required
          value={nova} onChange={e => setNova(e.target.value)} /></label>
        <label>Confirmar nova senha<input type="password" autoComplete="new-password" minLength={12} required
          value={repetir} onChange={e => setRepetir(e.target.value)} /></label>
        <button type="submit" disabled={ocupado}>{ocupado ? 'Atualizando...' : 'Alterar senha'}</button>
      </form>
      <p className="cf-pessoa-nota">Esta ação mantém sua sessão atual e encerra as outras sessões da conta.</p>
    </section>
  </main>;
}
