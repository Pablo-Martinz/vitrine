import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export default function CheckoutDialog({ onClose, couponCode, onSuccess }) {
  const [addresses, setAddresses] = useState([]);
  const [addressId, setAddressId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('pix');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);

  useEffect(() => {
    api('/addresses').then(result => {
      setAddresses(result);
      const preferred = result.find(address => address.principal) || result[0];
      if (preferred) setAddressId(String(preferred.id_endereco));
    }).catch(requestError => setError(requestError.message));
  }, []);

  const addAddress = async form => {
    const data = Object.fromEntries(new FormData(form));
    data.principal = addresses.length === 0;
    const address = await api('/addresses', { method: 'POST', body: JSON.stringify(data) });
    setAddresses(current => [...current, address]);
    setAddressId(String(address.id_endereco));
  };

  const submit = async event => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      let selectedAddressId = addressId;
      if (!addresses.length) {
        const address = await addAddress(event.currentTarget);
        selectedAddressId = String(address.id_endereco);
      }
      const order = await api('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          id_endereco: selectedAddressId,
          codigo_cupom: couponCode || undefined,
          metodo_pagamento: paymentMethod,
          parcelas: paymentMethod === 'cartao_credito' ? Number(new FormData(event.currentTarget).get('parcelas')) : 1,
        }),
      });
      setCreatedOrder(order);
      onSuccess();
      if (order.payment?.checkoutUrl) window.location.assign(order.payment.checkoutUrl);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !createdOrder) onClose(); }}>
    <section className="checkout-dialog" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
      <div className="checkout-dialog-head"><div><span className="eyebrow">FINALIZAÇÃO SEGURA</span><h2 id="checkout-title">{createdOrder ? 'Pedido confirmado' : 'Concluir compra'}</h2></div>{!createdOrder && <button className="close-drawer" type="button" aria-label="Fechar checkout" onClick={onClose}>×</button>}</div>
      {createdOrder ? <div className="order-created"><span className="order-check">✓</span><h3>{createdOrder.order.codigo_pedido}</h3><p>{createdOrder.message}</p><strong>Total: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(createdOrder.order.total))}</strong><button className="checkout-button" type="button" onClick={onClose}>Continuar comprando <span>↗</span></button></div> : <form className="checkout-form" onSubmit={submit}>
        {addresses.length ? <label>Endereço de entrega<select value={addressId} onChange={event => setAddressId(event.target.value)} required>{addresses.map(address => <option key={address.id_endereco} value={address.id_endereco}>{address.rua}, {address.numero || 's/n'} · {address.cidade}/{address.estado} · {address.cep}</option>)}</select></label> : <fieldset data-address-form><legend>Endereço de entrega</legend><div className="address-fields"><label>Destinatário<input name="nome_destinatario" required minLength="2" /></label><label>CEP<input name="cep" required pattern="[0-9]{5}-?[0-9]{3}" placeholder="00000-000" /></label><label>Rua<input name="rua" required minLength="2" /></label><label>Número<input name="numero" /></label><label>Complemento<input name="complemento" /></label><label>Bairro<input name="bairro" /></label><label>Cidade<input name="cidade" required /></label><label>UF<input name="estado" required minLength="2" maxLength="2" /></label></div></fieldset>}
        <label>Forma de pagamento<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="pix">Pix</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option><option value="boleto">Boleto</option></select></label>
        {paymentMethod === 'cartao_credito' && <label>Parcelas<select name="parcelas"><option value="1">1x</option><option value="2">2x</option><option value="3">3x</option><option value="6">6x</option><option value="12">12x</option></select></label>}
        {couponCode && <p className="checkout-coupon">Cupom aplicado: <strong>{couponCode}</strong></p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <p className="checkout-security">O total e o estoque serão recalculados no servidor antes da criação do pedido.</p>
        <button className="checkout-button" type="submit" disabled={busy}>{busy ? 'Validando pedido...' : 'Confirmar pedido'} <span>→</span></button>
      </form>}
    </section>
  </div>;
}