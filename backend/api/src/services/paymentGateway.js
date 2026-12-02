import { createHmac, timingSafeEqual } from 'node:crypto';

const mercadoPagoApi = 'https://api.mercadopago.com';

export async function createCheckoutPreference({ order, items, paymentMethod }) {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) return { configured: false, checkoutUrl: null };

  const payload = {
    external_reference: order.codigo_pedido,
    items: [{
      id: order.codigo_pedido,
      title: `Pedido ${order.codigo_pedido}`,
      description: `${items.length} item(ns) da Vitrine, incluindo frete e descontos aplicados`,
      quantity: 1,
      currency_id: 'BRL',
      unit_price: Number(order.total),
    }],
    notification_url: process.env.MERCADOPAGO_WEBHOOK_URL,
    metadata: { order_id: String(order.id_pedido) },
    payment_methods: {
      excluded_payment_types: {
        pix: [{ id: 'credit_card' }, { id: 'debit_card' }, { id: 'ticket' }],
        boleto: [{ id: 'credit_card' }, { id: 'debit_card' }, { id: 'bank_transfer' }],
        cartao_credito: [{ id: 'debit_card' }, { id: 'ticket' }, { id: 'bank_transfer' }],
        cartao_debito: [{ id: 'credit_card' }, { id: 'ticket' }, { id: 'bank_transfer' }],
      }[paymentMethod],
      installments: paymentMethod === 'cartao_credito' ? order.parcelas : 1,
    },
  };
  const result = await fetch(`${mercadoPagoApi}/checkout/preferences`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });
  if (!result.ok) throw Object.assign(new Error('Não foi possível iniciar o pagamento no Mercado Pago.'), { status: 502 });
  const preference = await result.json();
  return { configured: true, checkoutUrl: preference.init_point, preferenceId: preference.id };
}

export function verifyMercadoPagoSignature({ signature, requestId, paymentId, secret, now = Date.now() }) {
  if (!signature || !requestId || !paymentId || !secret) return false;
  const parts = Object.fromEntries(signature.split(',').map(part => part.trim().split('=')));
  const timestamp = Number(parts.ts);
  const timestampMs = timestamp < 1_000_000_000_000 ? timestamp * 1000 : timestamp;
  if (!parts.v1 || !Number.isFinite(timestamp) || Math.abs(now - timestampMs) > 5 * 60 * 1000) return false;
  const manifest = `id:${String(paymentId).toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest();
  let supplied;
  try {
    supplied = Buffer.from(parts.v1, 'hex');
  } catch {
    return false;
  }
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function fetchMercadoPagoPayment(paymentId) {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) throw Object.assign(new Error('Mercado Pago não configurado.'), { status: 503 });
  const result = await fetch(`${mercadoPagoApi}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!result.ok) throw Object.assign(new Error('Falha ao consultar pagamento no Mercado Pago.'), { status: 502 });
  return result.json();
}