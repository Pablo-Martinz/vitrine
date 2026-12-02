import { requireDatabase } from '../database/pool.js';

export async function listProductReviews(request, response, next) {
  try {
    const { rows } = await requireDatabase().query(
      `SELECT a.id_avaliacao AS id, a.nota AS rating, a.titulo AS title,
              a.comentario AS comment, a.compra_verificada AS verified,
              a.criado_em AS created_at, u.nome AS customer_name
       FROM avaliacoes a JOIN usuarios u ON u.id_usuario = a.id_usuario
       JOIN produtos p ON p.id_produto = a.id_produto
       WHERE p.slug = $1 AND a.aprovado = TRUE
       ORDER BY a.criado_em DESC LIMIT 100`,
      [request.params.slug],
    );
    return response.json({ items: rows });
  } catch (error) {
    return next(error);
  }
}

export async function createProductReview(request, response, next) {
  try {
    const database = requireDatabase();
    const product = await database.query('SELECT id_produto FROM produtos WHERE slug = $1 AND ativo = TRUE', [request.params.slug]);
    if (!product.rows[0]) return response.status(404).json({ error: 'Produto não encontrado.' });
    const verifiedPurchase = await database.query(
      `SELECT 1 FROM pedidos p
       JOIN itens_pedido ip ON ip.id_pedido = p.id_pedido
       JOIN variacoes_produtos v ON v.id_variacao = ip.id_variacao
       WHERE p.id_usuario = $1 AND p.status = 'entregue' AND v.id_produto = $2
       LIMIT 1`,
      [request.user.id_usuario, product.rows[0].id_produto],
    );
    const { rows } = await database.query(
      `INSERT INTO avaliacoes (id_usuario, id_produto, nota, titulo, comentario, compra_verificada, aprovado)
       VALUES ($1,$2,$3,$4,$5,$6,FALSE)
       RETURNING id_avaliacao AS id, nota AS rating, titulo AS title,
                 comentario AS comment, compra_verificada AS verified, criado_em AS created_at`,
      [request.user.id_usuario, product.rows[0].id_produto, request.validatedBody.nota,
        request.validatedBody.titulo, request.validatedBody.comentario, Boolean(verifiedPurchase.rowCount)],
    );
    return response.status(201).json({ ...rows[0], message: 'Avaliação enviada para moderação.' });
  } catch (error) {
    if (error.code === '23505') return response.status(409).json({ error: 'Você já avaliou este produto.' });
    return next(error);
  }
}