import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export default function AddressBook({ onBack, onLoginRequired }) {
  const [addresses, setAddresses] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAddresses = () => api('/addresses').then(setAddresses).catch(() => onLoginRequired());
  useEffect(() => { loadAddresses(); }, []);

  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.principal = addresses.length === 0;
    try { await api('/addresses', { method: 'POST', body: JSON.stringify(data) }); event.currentTarget.reset(); await loadAddresses(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  const setPrimary = async address => {
    try { await api(`/addresses/${address.id_endereco}`, { method: 'PATCH', body: JSON.stringify({ principal: true }) }); await loadAddresses(); }
    catch (requestError) { setError(requestError.message); }
  };
  const remove = async id => {
    try { await api(`/addresses/${id}`, { method: 'DELETE' }); await loadAddresses(); }
    catch (requestError) { setError(requestError.message); }
  };

  return <section className="account-page shell"><button className="text-link" type="button" onClick={onBack}>← Voltar à loja</button><div className="account-page-heading"><span className="eyebrow">SUA CONTA</span><h1>Endereços de entrega</h1></div>{error && <p className="form-error">{error}</p>}<div className="address-list">{addresses.map(address => <article className="address-card" key={address.id_endereco}><div><strong>{address.nome_destinatario} {address.principal && <span className="primary-label">Principal</span>}</strong><p>{address.rua}, {address.numero || 's/n'}{address.complemento ? ` · ${address.complemento}` : ''}<br />{address.bairro} · {address.cidade}/{address.estado}<br />CEP {address.cep}</p></div><div className="address-actions">{!address.principal && <button type="button" onClick={() => setPrimary(address)}>Definir principal</button>}<button type="button" onClick={() => remove(address.id_endereco)}>Excluir</button></div></article>)}</div><form className="address-form" onSubmit={submit}><h2>Novo endereço</h2><div className="address-fields"><label>Destinatário<input name="nome_destinatario" required minLength="2" /></label><label>CEP<input name="cep" required pattern="[0-9]{5}-?[0-9]{3}" placeholder="00000-000" /></label><label>Rua<input name="rua" required minLength="2" /></label><label>Número<input name="numero" /></label><label>Complemento<input name="complemento" /></label><label>Bairro<input name="bairro" /></label><label>Cidade<input name="cidade" required /></label><label>UF<input name="estado" required minLength="2" maxLength="2" /></label></div><button className="checkout-button" disabled={busy}>{busy ? 'Salvando...' : 'Adicionar endereço'} <span>+</span></button></form></section>;
}