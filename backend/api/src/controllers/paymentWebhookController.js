import { fetchMercadoPagoPayment, verifyMercadoPagoSignature } from '../services/paymentGateway.js';
import { requireDatabase } from '../database/pool.js';

const paymentStatusMap = {
  pending: 'pendente',
  in_process: 'processando',
  approved: 'aprovado',
  rejected: 'recusado',
  cancelled: 'recusado',
  refunded: 'estornado',
  charged_back: 'estornado',
};

export async function mercadoPagoWebhook(request, response, next) {
  const paymentId = request.query['data.id'] || request.body?.data?.id;
  const verified = verifyMercadoPagoSignature({
    signature: request.get('x-signature'),
    requestId: request.get('x-request-id'),
    paymentId,
    secret: process.env.MERCADOPAGO_WEBHOOK_SECRET,
  });
  if (!verified) return response.status(401).json({ error: 'Assinatura do webhook inválida.' });

  let gatewayPayment;
  try {
    gatewayPayment = await fetchMercadoPagoPayment(paymentId);
  } catch (error) {
    return next(error);
  }
  const mappedStatus = paymentStatusMap[gatewayPayment.status];
  if (!mappedStatus || !gatewayPayment.external_reference) return response.status(202).json({ received: true });

  const database = requireDatabase();
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT pg.id_pagamento, pg.status AS payment_status, pg.valor,
              p.id_pedido, p.codigo_pedido, p.status AS order_status, p.total
       FROM pagamentos pg JOIN pedidos p ON p.id_pedido = pg.id_pedido
       WHERE p.codigo_pedido = $1 FOR UPDATE OF pg, p`,
      [gatewayPayment.external_reference],
    );
    const record = result.rows[0];
    if (!record) {
      await client.query('ROLLBACK');
      return response.status(404).json({ error: 'Pedido do pagamento não encontrado.' });
    }
    if (Math.abs(Number(gatewayPayment.transaction_amount) - Number(record.total)) > 0.01) {
      await client.query('ROLLBACK');
      return response.status(409).json({ error: 'Valor do pagamento divergente.' });
    }
    const gatewayIdentifier = `mp-${gatewayPayment.id}-${gatewayPayment.status}-${gatewayPayment.status_detail || ''}`;
    const transaction = await client.query(
      `INSERT INTO transacoes_pagamento (id_pagamento, identificador_gateway, tipo, status, resposta_gateway)
       VALUES ($1,$2,$3,$4,$5::jsonb) ON CONFLICT (identificador_gateway) WHERE identificador_gateway IS NOT NULL DO NOTHING
       RETURNING id_transacao`,
      [record.id_pagamento, gatewayIdentifier,
        mappedStatus === 'aprovado' ? 'captura' : mappedStatus === 'estornado' ? 'estorno' : 'autorizacao',
        gatewayPayment.status,
        JSON.stringify({ status: gatewayPayment.status, status_detail: gatewayPayment.status_detail, payment_type_id: gatewayPayment.payment_type_id, transaction_amount: gatewayPayment.transaction_amount, currency_id: gatewayPayment.currency_id })],
    );
    if (!transaction.rowCount) {
      await client.query('COMMIT');
      return response.json({ received: true, duplicate: true });
    }

    const priorOrderStatus = record.order_status;
    const nextOrderStatus = mappedStatus === 'aprovado' && priorOrderStatus === 'aguardando_pagamento'
      ? 'pagamento_aprovado'
      : mappedStatus === 'estornado' ? 'reembolsado' : priorOrderStatus;
    await client.query(
      `UPDATE pagamentos SET status = $2, codigo_transacao = $3,
         pago_em = CASE WHEN $2 = 'aprovado' THEN CURRENT_TIMESTAMP ELSE pago_em END
       WHERE id_pagamento = $1`,
      [record.id_pagamento, mappedStatus, String(gatewayPayment.id)],
    );
    if (nextOrderStatus !== priorOrderStatus) {
      if (mappedStatus === 'aprovado') {
        const orderItems = await client.query(
          `SELECT ip.id_variacao, ip.quantidade FROM itens_pedido ip
           WHERE ip.id_pedido = $1 ORDER BY ip.id_variacao FOR UPDATE`,
          [record.id_pedido],
        );
        for (const item of orderItems.rows) {
          const consumed = await client.query(
            `UPDATE estoque SET quantidade = quantidade - $2,
               quantidade_reservada = quantidade_reservada - $2,
               atualizado_em = CURRENT_TIMESTAMP
             WHERE id_variacao = $1 AND quantidade >= $2 AND quantidade_reservada >= $2
             RETURNING id_estoque`,
            [item.id_variacao, item.quantidade],
          );
          if (!consumed.rowCount) throw Object.assign(new Error('Reserva de estoque não encontrada.'), { status: 409 });
          await client.query(
            `INSERT INTO movimentacoes_estoque (id_variacao, tipo, quantidade, motivo)
             VALUES ($1, 'saida', $2, $3)`,
            [item.id_variacao, item.quantidade, `Pagamento aprovado: ${record.codigo_pedido}`],
          );
        }
      }
      await client.query('UPDATE pedidos SET status = $2, atualizado_em = CURRENT_TIMESTAMP WHERE id_pedido = $1', [record.id_pedido, nextOrderStatus]);
      await client.query(
        `INSERT INTO historico_pedidos (id_pedido, status_anterior, novo_status, observacao)
         VALUES ($1,$2,$3,$4)`,
        [record.id_pedido, priorOrderStatus, nextOrderStatus, `Atualização confirmada pelo Mercado Pago (${gatewayPayment.status}).`],
      );
      if (nextOrderStatus === 'reembolsado') {
        await client.query(`UPDATE entregas SET status = 'problema' WHERE id_pedido = $1 AND status = 'aguardando'`, [record.id_pedido]);
      }
    }
    if (mappedStatus === 'recusado' && ['pendente', 'processando'].includes(record.payment_status)) {
      const orderItems = await client.query(
        'SELECT id_variacao, quantidade FROM itens_pedido WHERE id_pedido = $1 ORDER BY id_variacao FOR UPDATE',
        [record.id_pedido],
      );
      for (const item of orderItems.rows) {
        const released = await client.query(
          `UPDATE estoque SET quantidade_reservada = quantidade_reservada - $2,
             atualizado_em = CURRENT_TIMESTAMP
           WHERE id_variacao = $1 AND quantidade_reservada >= $2
           RETURNING id_estoque`,
          [item.id_variacao, item.quantidade],
        );
        if (!released.rowCount) throw Object.assign(new Error('Reserva de estoque não encontrada.'), { status: 409 });
        await client.query(
          `INSERT INTO movimentacoes_estoque (id_variacao, tipo, quantidade, motivo)
           VALUES ($1, 'cancelamento_reserva', $2, $3)`,
          [item.id_variacao, item.quantidade, `Pagamento recusado: ${record.codigo_pedido}`],
        );
      }
    }
    await client.query('COMMIT');
    return response.json({ received: true });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
}