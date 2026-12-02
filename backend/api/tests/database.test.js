import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { createOrder } from '../src/services/checkoutService.js';
import { createHmac } from 'node:crypto';
import { verifyMercadoPagoSignature } from '../src/services/paymentGateway.js';
import { findProductBySlug, listProducts } from '../src/models/productModel.js';

const schema = await readFile(fileURLToPath(new URL('../sql.sql', import.meta.url)), 'utf8');
const guards = await readFile(fileURLToPath(new URL('../src/database/migrations/002_commerce_guards.sql', import.meta.url)), 'utf8');
const passwordRecovery = await readFile(fileURLToPath(new URL('../src/database/migrations/003_password_recovery.sql', import.meta.url)), 'utf8');
const newsletterMigration = await readFile(fileURLToPath(new URL('../src/database/migrations/004_newsletter.sql', import.meta.url)), 'utf8');
const seed = await readFile(fileURLToPath(new URL('../src/database/seed.sql', import.meta.url)), 'utf8');

test('schema, guard migration, seed and order totals work on PostgreSQL', async () => {
  const database = new PGlite();
  try {
    await database.exec(schema);
    await database.exec(guards);
    await database.exec(passwordRecovery);
    await database.exec(newsletterMigration);
    await database.exec(seed);
    await database.exec(seed);

    const counts = await database.query(`
      SELECT
        (SELECT COUNT(*) FROM produtos) AS products,
        (SELECT COUNT(*) FROM categorias) AS categories,
        (SELECT COUNT(*) FROM imagens_produtos) AS images,
        (SELECT COUNT(*) FROM variacoes_produtos) AS variations,
        (SELECT COUNT(*) FROM estoque) AS stock_rows
    `);
    assert.deepEqual(counts.rows[0], {
      products: 12,
      categories: 5,
      images: 12,
      variations: 16,
      stock_rows: 16,
    });

    const catalog = await listProducts(database, {
      search: 'fone', category: 'tecnologia', brand: 'SONORA',
      minPrice: 200, maxPrice: 250, offers: true, sort: 'price-asc', page: 1, limit: 1,
    });
    assert.equal(catalog.pagination.total, 1);
    assert.equal(catalog.items[0].slug, 'fone-pulse-pro');
    assert.equal(catalog.items[0].variations.some(variation => variation.sku === 'VT-FONE-PULSE-PRETO'), true);
    const productDetails = await findProductBySlug(database, 'tenis-urban-flow');
    assert.equal(productDetails.variations.length, 4);
    assert.equal(productDetails.variations.some(variation => variation.size === '38'), true);

    const user = await database.query(`
      INSERT INTO usuarios (nome, email, senha_hash)
      VALUES ('Cliente Teste', 'cliente@test.local', 'hash')
      RETURNING id_usuario
    `);
    const order = await database.query(`
      INSERT INTO pedidos (
        codigo_pedido, id_usuario, nome_destinatario, cep, rua, cidade, estado, frete
      ) VALUES ('VT-TEST-001', $1, 'Cliente Teste', '01000-000', 'Rua Teste', 'São Paulo', 'SP', 10)
      RETURNING id_pedido
    `, [user.rows[0].id_usuario]);
    await database.query(`
      INSERT INTO itens_pedido (
        id_pedido, id_variacao, nome_produto, sku, quantidade, preco_unitario, subtotal
      ) VALUES (
        $1, (SELECT id_variacao FROM variacoes_produtos WHERE sku = 'VT-FONE-PULSE-PRETO'),
        'Fone teste', 'VT-FONE-PULSE-PRETO', 2, 100, 200
      )
    `, [order.rows[0].id_pedido]);
    const totals = await database.query('SELECT subtotal, total FROM pedidos WHERE id_pedido = $1', [order.rows[0].id_pedido]);
    assert.equal(Number(totals.rows[0].subtotal), 200);
    assert.equal(Number(totals.rows[0].total), 210);

    const shopper = await database.query(`
      INSERT INTO usuarios (nome, email, senha_hash)
      VALUES ('Comprador Teste', 'comprador@test.local', 'hash')
      RETURNING id_usuario
    `);
    const address = await database.query(`
      INSERT INTO enderecos (id_usuario, nome_destinatario, cep, rua, cidade, estado)
      VALUES ($1, 'Comprador Teste', '01000000', 'Rua Teste', 'São Paulo', 'SP')
      RETURNING id_endereco
    `, [shopper.rows[0].id_usuario]);
    const cart = await database.query('INSERT INTO carrinhos (id_usuario) VALUES ($1) RETURNING id_carrinho', [shopper.rows[0].id_usuario]);
    await database.query(
      `INSERT INTO itens_carrinho (id_carrinho, id_variacao, quantidade)
       VALUES ($1, (SELECT id_variacao FROM variacoes_produtos WHERE sku = 'VT-FONE-PULSE-PRETO'), 1)`,
      [cart.rows[0].id_carrinho],
    );
    await database.query(`
      INSERT INTO cupons (codigo, tipo, valor, valor_minimo, limite_uso, limite_por_usuario, validade)
      VALUES ('TESTE10', 'percentual', 10, 0, 20, 1, CURRENT_TIMESTAMP + INTERVAL '1 day')
    `);
    const transactionalPool = {
      connect: async () => ({ query: (sql, params) => database.query(sql, params), release: () => {} }),
    };
    const checkout = await createOrder({
      database: transactionalPool,
      userId: shopper.rows[0].id_usuario,
      addressId: address.rows[0].id_endereco,
      couponCode: 'TESTE10',
      paymentMethod: 'pix',
      installments: 1,
    });
    assert.equal(checkout.order.status, 'aguardando_pagamento');
    assert.equal(checkout.order.subtotal, 219);
    assert.equal(checkout.order.desconto, 21.9);
    assert.equal(checkout.order.frete, 16.5);
    assert.equal(checkout.order.total, 213.6);
    const reservation = await database.query(`
      SELECT e.quantidade_reservada,
             (SELECT COUNT(*) FROM itens_carrinho WHERE id_carrinho = $1) AS cart_items
      FROM estoque e JOIN variacoes_produtos v ON v.id_variacao = e.id_variacao
      WHERE v.sku = 'VT-FONE-PULSE-PRETO'
    `, [cart.rows[0].id_carrinho]);
    assert.equal(reservation.rows[0].quantidade_reservada, 1);
    assert.equal(reservation.rows[0].cart_items, 0);
    const recoverySchema = await database.query(`
      SELECT to_regclass('public.recuperacoes_senha') AS table_name,
             EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_name = 'usuarios' AND column_name = 'senha_alterada_em') AS password_timestamp
    `);
    assert.equal(recoverySchema.rows[0].table_name, 'recuperacoes_senha');
    assert.equal(recoverySchema.rows[0].password_timestamp, true);
    await database.query("INSERT INTO assinantes_newsletter (email) VALUES ('news@test.local') ON CONFLICT DO NOTHING");
    await database.query("INSERT INTO assinantes_newsletter (email) VALUES ('NEWS@test.local') ON CONFLICT DO NOTHING");
    const subscribers = await database.query('SELECT COUNT(*)::int AS total FROM assinantes_newsletter');
    assert.equal(subscribers.rows[0].total, 1);
  } finally {
    await database.close();
  }
});

test('Mercado Pago signature rejects tampering and stale events', () => {
  const secret = 'local-webhook-secret';
  const requestId = 'request-123';
  const paymentId = '987654321';
  const createSignature = timestamp => {
    const manifest = `id:${paymentId};request-id:${requestId};ts:${timestamp};`;
    return `ts=${timestamp},v1=${createHmac('sha256', secret).update(manifest).digest('hex')}`;
  };
  const secondsTimestamp = String(Math.floor(Date.now() / 1000));
  const millisecondsTimestamp = String(Date.now());

  assert.equal(verifyMercadoPagoSignature({ signature: createSignature(secondsTimestamp), requestId, paymentId, secret }), true);
  assert.equal(verifyMercadoPagoSignature({ signature: createSignature(millisecondsTimestamp), requestId, paymentId, secret }), true);
  assert.equal(verifyMercadoPagoSignature({ signature: createSignature(secondsTimestamp), requestId, paymentId: '987654322', secret }), false);
  assert.equal(verifyMercadoPagoSignature({ signature: 'ts=1,v1=invalid', requestId, paymentId, secret }), false);
});