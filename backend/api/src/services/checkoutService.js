import { randomBytes } from 'node:crypto';
import { reserveCoupon } from './couponService.js';
import { calculateShipping } from './shippingService.js';

const roundMoney = value => Math.round((value + Number.EPSILON) * 100) / 100;

export async function createOrder({ database, userId, addressId, couponCode, paymentMethod, installments }) {
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    const cart = await client.query('SELECT id_carrinho FROM carrinhos WHERE id_usuario = $1 FOR UPDATE', [userId]);
    if (!cart.rows[0]) throw Object.assign(new Error('Seu carrinho está vazio.'), { status: 400 });

    const address = await client.query(
      `SELECT nome_destinatario, cep, rua, numero, complemento, bairro, cidade, estado
       FROM enderecos WHERE id_endereco = $1 AND id_usuario = $2`,
      [addressId, userId],
    );
    if (!address.rows[0]) throw Object.assign(new Error('Endereço de entrega não encontrado.'), { status: 404 });

    const cartItems = await client.query(
            `SELECT ic.id_variacao, ic.quantidade AS quantidade_item, v.sku, v.preco_adicional,
              p.id_produto, p.nome, p.preco, p.preco_promocional, p.peso,
              e.quantidade AS estoque_total, e.quantidade_reservada AS estoque_reservado
       FROM itens_carrinho ic
       JOIN variacoes_produtos v ON v.id_variacao = ic.id_variacao AND v.ativa = TRUE
       JOIN produtos p ON p.id_produto = v.id_produto AND p.ativo = TRUE
       JOIN estoque e ON e.id_variacao = v.id_variacao
       WHERE ic.id_carrinho = $1
       ORDER BY e.id_estoque
       FOR UPDATE OF e`,
      [cart.rows[0].id_carrinho],
    );
    if (!cartItems.rowCount) throw Object.assign(new Error('Seu carrinho está vazio.'), { status: 400 });

    let subtotal = 0;
    let totalWeight = 0;
    const lineItems = cartItems.rows.map(item => {
      const available = Number(item.estoque_total) - Number(item.estoque_reservado);
      if (item.quantidade_item > available) {
        throw Object.assign(new Error(`Estoque insuficiente para ${item.nome}. Disponível: ${available}.`), { status: 409 });
      }
      const unitPrice = roundMoney(Number(item.preco_promocional ?? item.preco) + Number(item.preco_adicional));
      subtotal = roundMoney(subtotal + unitPrice * Number(item.quantidade_item));
      totalWeight += Number(item.peso) * Number(item.quantidade_item);
      return { ...item, unitPrice, quantity: Number(item.quantidade_item) };
    });

    const code = `VT-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const coupon = await reserveCoupon(client, { code: couponCode || '', userId, subtotal });
    const shipping = calculateShipping({ postalCode: address.rows[0].cep, weightKg: totalWeight, subtotal: subtotal - coupon.discount });
    const total = roundMoney(Math.max(0, subtotal - coupon.discount + shipping));
    const destination = address.rows[0];
    const orderResult = await client.query(
      `INSERT INTO pedidos (
         codigo_pedido, id_usuario, id_cupom, nome_destinatario, cep, rua,
         numero, complemento, bairro, cidade, estado, subtotal, desconto, frete, total
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING id_pedido, codigo_pedido, status, subtotal, desconto, frete, total, criado_em`,
      [code, userId, coupon.couponId, destination.nome_destinatario, destination.cep, destination.rua,
        destination.numero, destination.complemento, destination.bairro, destination.cidade,
        destination.estado, subtotal, coupon.discount, shipping, total],
    );
    const order = orderResult.rows[0];

    for (const item of lineItems) {
      const lineSubtotal = roundMoney(item.unitPrice * item.quantity);
      await client.query(
        `INSERT INTO itens_pedido (id_pedido, id_variacao, nome_produto, sku, quantidade, preco_unitario, subtotal)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [order.id_pedido, item.id_variacao, item.nome, item.sku, item.quantity, item.unitPrice, lineSubtotal],
      );
      await client.query(
        `UPDATE estoque SET quantidade_reservada = quantidade_reservada + $2,
           atualizado_em = CURRENT_TIMESTAMP WHERE id_variacao = $1`,
        [item.id_variacao, item.quantity],
      );
      await client.query(
        `INSERT INTO movimentacoes_estoque (id_variacao, tipo, quantidade, motivo, id_usuario)
         VALUES ($1, 'reserva', $2, $3, $4)`,
        [item.id_variacao, item.quantity, `Reserva do pedido ${code}`, userId],
      );
    }
    if (coupon.couponId) {
      await client.query(
        'INSERT INTO cupons_utilizados (id_cupom, id_usuario, id_pedido) VALUES ($1,$2,$3)',
        [coupon.couponId, userId, order.id_pedido],
      );
    }
    await client.query(
      `INSERT INTO pagamentos (id_pedido, metodo, valor, parcelas)
       VALUES ($1,$2,$3,$4)`,
      [order.id_pedido, paymentMethod, total, paymentMethod === 'cartao_credito' ? installments : 1],
    );
    await client.query('INSERT INTO entregas (id_pedido, valor_frete) VALUES ($1,$2)', [order.id_pedido, shipping]);
    await client.query(
      `INSERT INTO historico_pedidos (id_pedido, status_anterior, novo_status, observacao)
       VALUES ($1, NULL, 'aguardando_pagamento', 'Pedido criado; estoque reservado.')`,
      [order.id_pedido],
    );
    await client.query('DELETE FROM itens_carrinho WHERE id_carrinho = $1', [cart.rows[0].id_carrinho]);
    await client.query('COMMIT');

    return {
      order: { ...order, subtotal: Number(order.subtotal), desconto: Number(order.desconto), frete: Number(order.frete), total: Number(order.total) },
      items: lineItems.map(item => ({ sku: item.sku, name: item.nome, quantity: item.quantity, unitPrice: item.unitPrice })),
      parcelas: paymentMethod === 'cartao_credito' ? installments : 1,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}