import { useState } from 'react';
import { api } from '../services/api.js';

export default function AuthDialog({ user, onClose, onAuthenticated, onLoggedOut }) {
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!user && !onClose) return null;

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (mode === 'forgot') {
        const result = await api('/auth/forgot-password', { method: 'POST', body: JSON.stringify(data) });
        setSuccess(result.message);
      } else {
        const result = await api(`/auth/${mode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify(data) });
        onAuthenticated(result.user);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    try {
      await api('/auth/logout', { method: 'POST' });
      onLoggedOut();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="close-drawer auth-close" type="button" aria-label="Fechar" onClick={onClose}>×</button>
      {user ? <>
        <span className="eyebrow">SUA CONTA</span><h2 id="auth-title">Olá, {user.nome}</h2><p className="account-email">{user.email}</p>
        <div className="account-actions"><button type="button" onClick={() => { onClose(); window.location.assign('/conta/perfil'); }}>Dados pessoais <span>↗</span></button><button type="button" onClick={() => { onClose(); window.location.assign('/conta/pedidos'); }}>Meus pedidos <span>↗</span></button><button type="button" onClick={() => { onClose(); window.location.assign('/conta/enderecos'); }}>Meus endereços <span>↗</span></button>{user.tipo === 'admin' && <button type="button" onClick={() => { onClose(); window.location.assign('/admin'); }}>Administração <span>↗</span></button>}</div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="auth-submit logout-button" type="button" onClick={logout} disabled={busy}>{busy ? 'Saindo...' : 'Sair da conta'}</button>
      </> : <>
        <span className="eyebrow">VITRINE · SUA CONTA</span><h2 id="auth-title">{mode === 'register' ? 'Criar sua conta' : mode === 'forgot' ? 'Recuperar senha' : 'Bem-vindo de volta'}</h2><p className="auth-subtitle">{mode === 'register' ? 'Seus pedidos e favoritos em um só lugar.' : mode === 'forgot' ? 'Enviaremos um link de redefinição se o e-mail estiver cadastrado.' : 'Entre para acompanhar seus pedidos.'}</p>
        {mode !== 'forgot' && <div className="auth-tabs" role="tablist"><button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); setSuccess(''); }}>Entrar</button><button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); setSuccess(''); }}>Criar conta</button></div>}
        <form className="auth-form" onSubmit={submit}>
          {mode === 'register' && <><label>Nome<input name="nome" autoComplete="given-name" minLength="2" maxLength="120" required /></label><label>Sobrenome<input name="sobrenome" autoComplete="family-name" maxLength="120" /></label></>}
          <label>E-mail<input type="email" name="email" autoComplete="email" maxLength="150" required /></label>
          {mode === 'register' && <label>Telefone<input type="tel" name="telefone" autoComplete="tel" maxLength="20" /></label>}
          {mode !== 'forgot' && <label>Senha<input type="password" name="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 10 : 1} maxLength="128" required />{mode === 'register' && <small>Use 10 caracteres, com maiúscula, minúscula e número.</small>}</label>}
          {error && <p className="form-error" role="alert">{error}</p>}
          {success && <p className="form-success" role="status">{success}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Aguarde...' : mode === 'register' ? 'Criar conta' : mode === 'forgot' ? 'Enviar link' : 'Entrar'} <span>→</span></button>
        </form>
        {mode === 'login' && <button className="forgot-link" type="button" onClick={() => { setMode('forgot'); setError(''); setSuccess(''); }}>Esqueci minha senha</button>}
        {mode === 'forgot' && <button className="forgot-link" type="button" onClick={() => { setMode('login'); setError(''); setSuccess(''); }}>Voltar para entrar</button>}
      </>}
    </section>
  </div>;
}