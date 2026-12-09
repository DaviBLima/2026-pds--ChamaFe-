import type { FormEvent } from "react";
import { useNavigate } from "react-router";
import "./Login.css";

function Login() {
      const navigate = useNavigate();

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    navigate("/dashboard");
  }

  return (
    <div className="login-page">

      <section className="login-banner">
        <div className="login-banner-content">
          <h1>ChamaFé</h1>

          <p>
            Gestão paroquial para conectar pessoas,
            organizar eventos e fortalecer a missão.
          </p>
        </div>
      </section>

      <section className="login-area">

       <form className="login-card"onSubmit={handleLogin}>

          <h2>Bem-vindo</h2>

          <p className="login-description">
            Entre com sua conta para acessar o sistema.
          </p>

          <div className="form-group">
            <label htmlFor="email">
              E-mail
            </label>

            <input
              id="email"
              type="email"
              placeholder="Digite seu e-mail"
            />
          </div>

          <div className="form-group">
            <label htmlFor="senha">
              Senha
            </label>

            <input
              id="senha"
              type="password"
              placeholder="Digite sua senha"
            />
          </div>

          <div className="login-options">

            <label className="remember">
              <input type="checkbox" />
              Lembrar-me
            </label>

            <button
              type="button"
              className="forgot-password"
            >
              Esqueci minha senha
            </button>

          </div>

          <button
            type="submit"
            className="login-button"
          >
            Entrar
          </button>

        </form>

      </section>

    </div>
  );
}

export default Login;