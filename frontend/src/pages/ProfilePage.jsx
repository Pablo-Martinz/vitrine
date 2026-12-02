import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export default function ProfilePage({ onBack, onLoginRequired }) {
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/auth/me').then(result => setProfile(result.user)).catch(() => onLoginRequired()); }, [onLoginRequired]);

  const submit = async event => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try { const result = await api('/auth/me', { method: 'PATCH', body: JSON.stringify(data) }); setProfile(result.user); setMessage('Dados atualizados.'); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  return <section className="account-page shell"><button className="text-link" type="button" onClick={onBack}>← Voltar à loja</button><div className="account-page-heading"><span className="eyebrow">SUA CONTA</span><h1>Dados pessoais</h1></div>{profile && <form className="profile-form" onSubmit={submit}><label>Nome<input name="nome" defaultValue={profile.nome} required minLength="2" maxLength="120" /></label><label>Sobrenome<input name="sobrenome" defaultValue={profile.sobrenome || ''} maxLength="120" /></label><label>E-mail<input value={profile.email} disabled /></label><label>Telefone<input name="telefone" defaultValue={profile.telefone || ''} maxLength="20" /></label>{error && <p className="form-error">{error}</p>}{message && <p className="form-success">{message}</p>}<button className="checkout-button" disabled={busy}>{busy ? 'Salvando...' : 'Salvar alterações'} <span>→</span></button></form>}</section>;
}