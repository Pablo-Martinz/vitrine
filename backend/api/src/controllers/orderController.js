import { requireDatabase } from '../database/pool.js';
import { createOrder } from '../services/checkoutService.js';
import { createCheckoutPreference } from '../services/paymentGateway.js';

export async function checkout(request, response, next) {
  try {
    const created = await createOrder({
      database: requireDatabase(),
      userId: request.user.id_usuario,
      addressId: request.validatedBody.id_endereco,
      couponCode: request.validatedBody.codigo_cupom,
      paymentMethod: request.validatedBody.metodo_pagamento,
      installments: request.validatedBody.parcelas,
    });
    let payment = { configured: false, checkoutUrl: null };
    let message = 'Pedido criado e estoque reservado. Configure o gateway para concluir o pagamento.';
    try {
      payment = await createCheckoutPreference({ order: { ...created.order, parcelas: created.parcelas }, items: created.items, paymentMethod: request.validatedBody.metodo_pagamento });
      if (payment.configured) {
        await requireDatabase().query(
          'UPDATE pagamentos SET codigo_transacao = $2 WHERE id_pedido = $1 AND status = $3',
          [created.order.id_pedido, payment.preferenceId, 'pendente'],
        );
        message = 'Pedido criado. Conclua o pagamento no ambiente seguro do Mercado Pago.';
      }
    } catch (error) {
      message = error.message;
    }
    return response.status(201).json({ order: created.order, payment, message });
  } catch (error) {
    return next(error);
  }
}

export async function listOrders(request, response, next) {
  try {
    const values = [];
    const condition = request.user.tipo === 'admin' ? '' : 'WHERE p.id_usuario = $1';
    if (condition) values.push(request.user.id_usuario);
    const { rows } = await requireDatabase().query(
      `SELECT p.id_pedido AS id, p.codigo_pedido AS code, p.status,
              p.subtotal, p.desconto, p.frete, p.total, p.criado_em,
              COUNT(ip.id_item)::int AS itens
       FROM pedidos p LEFT JOIN itens_pedido ip ON ip.id_pedido = p.id_pedido
       ${condition}
       GROUP BY p.id_pedido ORDER BY p.criado_em DESC LIMIT 100`,
      values,
    );
    return response.json(rows.map(order => ({ ...order, subtotal: Number(order.subtotal), desconto: Number(order.desconto), frete: Number(order.frete), total: Number(order.total) })));
  } catch (error) {
    return next(error);
  }
}

export async function getOrder(request, response, next) {
  try {
    const orderId = Number(request.params.orderId);
    const admin = request.user.tipo === 'admin';
    const { rows } = await requireDatabase().query(
      `SELECT p.*, json_agg(json_build_object(
         'name', ip.nome_produto, 'sku', ip.sku, 'quantity', ip.quantidade,
         'unitPrice', ip.preco_unitario, 'subtotal', ip.subtotal
       ) ORDER BY ip.id_item) AS items
       FROM pedidos p LEFT JOIN itens_pedido ip ON ip.id_pedido = p.id_pedido
       WHERE p.id_pedido = $1 ${admin ? '' : 'AND p.id_usuario = $2'}
       GROUP BY p.id_pedido`,
      admin ? [orderId] : [orderId, request.user.id_usuario],
    );
    if (!rows[0]) return response.status(404).json({ error: 'Pedido não encontrado.' });
    const history = await requireDatabase().query(
      `SELECT status_anterior, novo_status, observacao, criado_em
       FROM historico_pedidos WHERE id_pedido = $1 ORDER BY criado_em ASC`,
      [orderId],
    );
    const [payment, delivery] = await Promise.all([
      requireDatabase().query(
        `SELECT metodo,status,valor,parcelas,pago_em
         FROM pagamentos WHERE id_pedido = $1 ORDER BY criado_em DESC LIMIT 1`,
        [orderId],
      ),
      requireDatabase().query(
        `SELECT id_entrega,transportadora,codigo_rastreio,servico,valor_frete,status,previsao_entrega,entregue_em
         FROM entregas WHERE id_pedido = $1`,
        [orderId],
      ),
    ]);
    const tracking = delivery.rows[0] ? await requireDatabase().query(
      `SELECT status,descricao,cidade,estado,ocorrido_em
       FROM rastreamento_entregas WHERE id_entrega = $1 ORDER BY ocorrido_em ASC`,
      [delivery.rows[0].id_entrega],
    ) : { rows: [] };
    return response.json({
      ...rows[0],
      subtotal: Number(rows[0].subtotal), desconto: Number(rows[0].desconto),
      frete: Number(rows[0].frete), total: Number(rows[0].total),
      payment: payment.rows[0] ? { ...payment.rows[0], valor: Number(payment.rows[0].valor) } : null,
      delivery: delivery.rows[0] ? { ...delivery.rows[0], tracking: tracking.rows } : null,
      history: history.rows,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateOrderStatus(request, response, next) {
  const transitions = {
    aguardando_pagamento: ['cancelado'],
    pagamento_aprovado: ['em_separacao'],
    em_separacao: ['enviado'],
    enviado: ['entregue'],
    entregue: [],
    cancelado: [],
    reembolsado: [],
  };
  const database = requireDatabase();
  const client = await database.connect();
  try {
    const orderId = Number(request.params.orderId);
    const { status, observacao, transportadora, codigo_rastreio: trackingCode } = request.validatedBody;
    if (status === 'enviado' && !trackingCode) return response.status(400).json({ error: 'Informe o código de rastreamento ao enviar.' });
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT id_pedido,codigo_pedido,status,id_cupom FROM pedidos WHERE id_pedido = $1 FOR UPDATE',
      [orderId],
    );
    const order = rows[0];
    if (!order) { await client.query('ROLLBACK'); return response.status(404).json({ error: 'Pedido não encontrado.' }); }
    if (!transitions[order.status]?.includes(status)) {
      await client.query('ROLLBACK');
      return response.status(409).json({ error: `Transição inválida: ${order.status} → ${status}.` });
    }
    if (status === 'cancelado') {
      const { rows: items } = await client.query(
        'SELECT id_variacao,quantidade FROM itens_pedido WHERE id_pedido = $1 ORDER BY id_variacao FOR UPDATE',
        [orderId],
      );
      for (const item of items) {
        const released = await client.query(
          `UPDATE estoque SET quantidade_reservada = quantidade_reservada - $2,
             atualizado_em = CURRENT_TIMESTAMP
           WHERE id_variacao = $1 AND quantidade_reservada >= $2 RETURNING id_estoque`,
          [item.id_variacao, item.quantidade],
        );
        if (!released.rowCount) throw Object.assign(new Error('Reserva de estoque não encontrada.'), { status: 409 });
        await client.query(
          `INSERT INTO movimentacoes_estoque (id_variacao,tipo,quantidade,motivo,id_usuario)
           VALUES ($1,'cancelamento_reserva',$2,$3,$4)`,
          [item.id_variacao, item.quantidade, `Cancelamento do pedido ${order.codigo_pedido}`, request.user.id_usuario],
        );
      }
      await client.query("UPDATE pagamentos SET status = 'recusado' WHERE id_pedido = $1 AND status = 'pendente'", [orderId]);
      if (order.id_cupom) {
        await client.query('DELETE FROM cupons_utilizados WHERE id_cupom = $1 AND id_pedido = $2', [order.id_cupom, orderId]);
        await client.query('UPDATE cupons SET usos_realizados = GREATEST(usos_realizados - 1, 0) WHERE id_cupom = $1', [order.id_cupom]);
      }
    }
    await client.query('UPDATE pedidos SET status = $2, atualizado_em = CURRENT_TIMESTAMP WHERE id_pedido = $1', [orderId, status]);
    if (status === 'enviado') {
      await client.query(
        `UPDATE entregas SET status = 'em_transito', transportadora = $2, codigo_rastreio = $3
         WHERE id_pedido = $1`,
        [orderId, transportadora || null, trackingCode],
      );
    }
    if (status === 'entregue') {
      await client.query("UPDATE entregas SET status = 'entregue', entregue_em = CURRENT_TIMESTAMP WHERE id_pedido = $1", [orderId]);
    }
    if (['enviado', 'entregue'].includes(status)) {
      await client.query(
        `INSERT INTO rastreamento_entregas (id_entrega,status,descricao)
         SELECT id_entrega,$2,$3 FROM entregas WHERE id_pedido = $1`,
        [orderId, status === 'enviado' ? 'Em trânsito' : 'Entregue', observacao || `Pedido ${status}.`],
      );
    }
    await client.query(
      `INSERT INTO historico_pedidos (id_pedido,status_anterior,novo_status,observacao,alterado_por)
       VALUES ($1,$2,$3,$4,$5)`,
      [orderId, order.status, status, observacao || null, request.user.id_usuario],
    );
    await client.query('COMMIT');
    return response.json({ id: orderId, code: order.codigo_pedido, status });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally { client.release(); }
}