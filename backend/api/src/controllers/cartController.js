import { requireDatabase } from '../database/pool.js';

async function getOrCreateCart(client, userId) {
  const { rows } = await client.query(
    `INSERT INTO carrinhos (id_usuario) VALUES ($1)
     ON CONFLICT (id_usuario) DO UPDATE SET atualizado_em = CURRENT_TIMESTAMP
     RETURNING id_carrinho`,
    [userId],
  );
  return rows[0].id_carrinho;
}

export async function getCart(request, response, next) {
  try {
    const database = requireDatabase();
    const { rows } = await database.query(
      `SELECT ic.id_variacao, ic.quantidade, v.sku, v.nome_variacao, v.cor, v.tamanho,
              v.preco_adicional, p.id_produto, p.nome, p.slug, p.preco,
              p.preco_promocional, c.nome AS categoria, COALESCE(m.nome, '') AS marca,
              COALESCE(i.url, '') AS imagem,
              GREATEST(COALESCE(e.quantidade, 0) - COALESCE(e.quantidade_reservada, 0), 0)::int AS estoque_disponivel
       FROM carrinhos car
       JOIN itens_carrinho ic ON ic.id_carrinho = car.id_carrinho
       JOIN variacoes_produtos v ON v.id_variacao = ic.id_variacao
       JOIN produtos p ON p.id_produto = v.id_produto
       JOIN categorias c ON c.id_categoria = p.id_categoria
       LEFT JOIN marcas m ON m.id_marca = p.id_marca
       LEFT JOIN estoque e ON e.id_variacao = v.id_variacao
       LEFT JOIN LATERAL (
         SELECT url FROM imagens_produtos WHERE id_produto = p.id_produto
         ORDER BY imagem_principal DESC, ordem ASC LIMIT 1
       ) i ON TRUE
       WHERE car.id_usuario = $1 ORDER BY ic.adicionado_em DESC`,
      [request.user.id_usuario],
    );
    const items = rows.map(row => ({
      variationId: row.id_variacao,
      sku: row.sku,
      variation: { name: row.nome_variacao, color: row.cor, size: row.tamanho },
      quantity: row.quantidade,
      stock: row.estoque_disponivel,
      product: {
        id: row.id_produto, name: row.nome, slug: row.slug, category: row.categoria,
        brand: row.marca, image: row.imagem, price: Number(row.preco),
        promoPrice: row.preco_promocional === null ? null : Number(row.preco_promocional),
        priceAdditional: Number(row.preco_adicional),
      },
    }));
    return response.json({ items, subtotal: items.reduce((sum, item) => sum + (item.product.promoPrice ?? item.product.price) * item.quantity, 0) });
  } catch (error) {
    return next(error);
  }
}

export async function addCartItem(request, response, next) {
  const database = requireDatabase();
  const client = await database.connect();
  try {
    const { id_variacao: variationId, quantidade: quantity } = request.validatedBody;
    await client.query('BEGIN');
    const { rows: inventory } = await client.query(
      `SELECT e.quantidade, e.quantidade_reservada
       FROM variacoes_produtos v
       JOIN produtos p ON p.id_produto = v.id_produto AND p.ativo = TRUE
       JOIN estoque e ON e.id_variacao = v.id_variacao
       WHERE v.id_variacao = $1 AND v.ativa = TRUE FOR UPDATE OF e`,
      [variationId],
    );
    if (!inventory[0]) {
      await client.query('ROLLBACK');
      return response.status(404).json({ error: 'Variação indisponível.' });
    }
    const available = inventory[0].quantidade - inventory[0].quantidade_reservada;
    const cartId = await getOrCreateCart(client, request.user.id_usuario);
    const existing = await client.query('SELECT quantidade FROM itens_carrinho WHERE id_carrinho = $1 AND id_variacao = $2', [cartId, variationId]);
    const nextQuantity = Number(existing.rows[0]?.quantidade || 0) + quantity;
    if (nextQuantity > available) {
      await client.query('ROLLBACK');
      return response.status(409).json({ error: `Estoque insuficiente. Disponível: ${available}.` });
    }
    await client.query(
      `INSERT INTO itens_carrinho (id_carrinho, id_variacao, quantidade)
       VALUES ($1, $2, $3)
       ON CONFLICT (id_carrinho, id_variacao) DO UPDATE SET quantidade = EXCLUDED.quantidade`,
      [cartId, variationId, nextQuantity],
    );
    await client.query('COMMIT');
    return response.status(201).json({ id_variacao: variationId, quantidade: nextQuantity });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
}

export async function updateCartItem(request, response, next) {
  const database = requireDatabase();
  const client = await database.connect();
  try {
    const variationId = Number(request.params.variationId);
    const quantity = request.validatedBody.quantidade;
    await client.query('BEGIN');
    const cart = await client.query('SELECT id_carrinho FROM carrinhos WHERE id_usuario = $1 FOR UPDATE', [request.user.id_usuario]);
    if (!cart.rows[0]) {
      await client.query('ROLLBACK');
      return response.status(404).json({ error: 'Carrinho não encontrado.' });
    }
    if (quantity === 0) {
      await client.query('DELETE FROM itens_carrinho WHERE id_carrinho = $1 AND id_variacao = $2', [cart.rows[0].id_carrinho, variationId]);
      await client.query('COMMIT');
      return response.status(204).end();
    }
    const stock = await client.query(
      `SELECT e.quantidade - e.quantidade_reservada AS disponivel
       FROM estoque e JOIN variacoes_produtos v ON v.id_variacao = e.id_variacao
       WHERE v.id_variacao = $1 AND v.ativa = TRUE FOR UPDATE OF e`,
      [variationId],
    );
    if (!stock.rows[0] || quantity > stock.rows[0].disponivel) {
      await client.query('ROLLBACK');
      return response.status(409).json({ error: 'Quantidade indisponível no estoque.' });
    }
    const { rowCount } = await client.query(
      'UPDATE itens_carrinho SET quantidade = $3 WHERE id_carrinho = $1 AND id_variacao = $2',
      [cart.rows[0].id_carrinho, variationId, quantity],
    );
    if (!rowCount) {
      await client.query('ROLLBACK');
      return response.status(404).json({ error: 'Item não encontrado no carrinho.' });
    }
    await client.query('COMMIT');
    return response.json({ id_variacao: variationId, quantidade: quantity });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
}

export async function removeCartItem(request, response, next) {
  try {
    const { rowCount } = await requireDatabase().query(
      `DELETE FROM itens_carrinho ic USING carrinhos c
       WHERE ic.id_carrinho = c.id_carrinho AND c.id_usuario = $1 AND ic.id_variacao = $2`,
      [request.user.id_usuario, Number(request.params.variationId)],
    );
    if (!rowCount) return response.status(404).json({ error: 'Item não encontrado no carrinho.' });
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
}