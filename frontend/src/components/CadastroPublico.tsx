import { useState, type FormEvent } from 'react';
import './CadastroPublico.css';

export type UsuarioNovo = {
  id: number;
  email: string;
  papel: 'PESSOA';
  pessoaId: number;
  eventosCoordenados: number[];
};

type Props = {
  onCriado: (usuario: UsuarioNovo) => void;
  onVoltar: () => void;
};

export default function CadastroPublico({ onCriado, onVoltar }: Props) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function cadastrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    setErro('');
    if (senha !== confirmacao) { setErro('As duas senhas precisam ser iguais.'); return; }
    setEnviando(true);
    try {
      const resposta = await fetch('/api/auth/cadastro', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-ChamaFe-Request': '1' },
        body: JSON.stringify({ nome: nome.trim(), email: email.trim().toLowerCase(), senha }),
      });
      const dados: unknown = await resposta.json().catch(() => null);
      if (!resposta.ok) {
        const mensagem = dados && typeof dados === 'object' && 'message' in dados
          ? (dados as { message?: unknown }).message : null;
        throw new Error(typeof mensagem === 'string' ? mensagem : 'Não foi possível concluir o cadastro.');
      }
      const usuario = dados && typeof dados === 'object' && 'usuario' in dados
        ? (dados as { usuario?: UsuarioNovo }).usuario : undefined;
      if (!usuario || usuario.papel !== 'PESSOA' || !usuario.pessoaId) {
        throw new Error('O cadastro foi recebido, mas não foi possível confirmar a sessão. Volte e tente entrar.');
      }
      // Confirmar o cookie com /auth/me antes de abrir o painel.
      const sessao = await fetch('/api/auth/me', { credentials: 'include' });
      if (!sessao.ok) {
        throw new Error('Conta criada, mas a sessão não foi reconhecida. Volte à entrada e use seu e-mail e senha. Não cadastre novamente.');
      }
      setSenha(''); setConfirmacao('');
      onCriado(usuario);
    } catch (e) {
      setSenha(''); setConfirmacao('');
      setErro(e instanceof Error ? e.message : 'Falha de conexão. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  }

  return <main className="cf-acesso-raiz cf-acesso-entrada">
    <form className="cf-acesso-login cf-cadastro-publico" onSubmit={(e) => void cadastrar(e)}>
      <div className="cf-acesso-marca">ChamaFé</div>
      <h1>Criar minha conta</h1>
      <p className="cf-cadastro-descricao">É seu primeiro acesso? Preencha os campos abaixo. Você não precisa pedir autorização.</p>
      <label>Seu nome completo
        <input autoFocus type="text" autoComplete="name" minLength={2} maxLength={160}
          placeholder="Ex.: Maria Silva" required value={nome} onChange={(e) => setNome(e.target.value)} />
      </label>
      <label>Seu e-mail
        <input type="email" autoComplete="email" maxLength={254}
          placeholder="voce@exemplo.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>Crie uma senha
        <input type={mostrar ? 'text' : 'password'} autoComplete="new-password"
          minLength={12} maxLength={128} required value={senha} onChange={(e) => setSenha(e.target.value)} />
        <span className="cf-cadastro-ajuda">Use pelo menos 12 caracteres.</span>
      </label>
      <label>Repita a senha
        <input type={mostrar ? 'text' : 'password'} autoComplete="new-password"
          minLength={12} maxLength={128} required value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
      </label>
      <label className="cf-cadastro-ver-senha">
        <input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} />
        Mostrar as senhas
      </label>
      {erro && <p className="cf-acesso-erro" role="alert">{erro}</p>}
      <button type="submit" disabled={enviando}>{enviando ? 'Criando sua conta...' : 'Criar conta e entrar'}</button>
      <button type="button" className="cf-cadastro-voltar" onClick={onVoltar} disabled={enviando}>Já tenho conta. Voltar para entrar</button>
      <p className="cf-cadastro-nota">Seu acesso será do tipo <strong>Pessoa</strong>. Funções de coordenação continuam restritas a usuários autorizados.</p>
    </form>
  </main>;
}
