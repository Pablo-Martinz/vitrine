import { useState } from 'react';
import { api } from '../services/api.js';

export default function PasswordReset({ onBack }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);
  const token = new URLSearchParams(window.location.search).get('token') || '';

  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.token = token;
    if (data.password !== data.confirmPassword) { setError('As senhas não coincidem.'); setBusy(false); return; }
    delete data.confirmPassword;
    try { await api('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }); setComplete(true); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  return <section className="password-reset shell"><div className="reset-panel"><span className="eyebrow">SEGURANÇA DA CONTA</span><h1>Redefinir senha</h1>{complete ? <><p>Sua senha foi alterada. Entre novamente com a nova senha.</p><button className="checkout-button" type="button" onClick={onBack}>Voltar à loja <span>↗</span></button></> : <form className="auth-form" onSubmit={submit}><label>Nova senha<input type="password" name="password" minLength="10" maxLength="128" required autoComplete="new-password" /><small>Use 10 caracteres, com maiúscula, minúscula e número.</small></label><label>Confirmar senha<input type="password" name="confirmPassword" minLength="10" maxLength="128" required autoComplete="new-password" /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="auth-submit" disabled={busy}>{busy ? 'Salvando...' : 'Salvar nova senha'} <span>→</span></button></form>}</div></section>;
}