import { Router } from 'express';
import { requireDatabase } from '../database/pool.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', async (request, response, next) => {
  try {
    const { rows } = await requireDatabase().query(
      `SELECT p.id_produto AS id, p.nome AS name, p.slug,
              p.preco AS price, p.preco_promocional AS "promoPrice",
              c.nome AS category, COALESCE(m.nome, '') AS brand,
              COALESCE(i.url, '') AS image
       FROM favoritos f JOIN produtos p ON p.id_produto = f.id_produto
       JOIN categorias c ON c.id_categoria = p.id_categoria
       LEFT JOIN marcas m ON m.id_marca = p.id_marca
       LEFT JOIN LATERAL (
         SELECT url FROM imagens_produtos WHERE id_produto = p.id_produto
         ORDER BY imagem_principal DESC, ordem ASC LIMIT 1
       ) i ON TRUE
       WHERE f.id_usuario = $1 ORDER BY f.criado_em DESC`,
      [request.user.id_usuario],
    );
    return response.json(rows);
  } catch (error) {
    return next(error);
  }
});

router.post('/:productId', async (request, response, next) => {
  try {
    const productId = Number(request.params.productId);
    if (!Number.isSafeInteger(productId) || productId <= 0) return response.status(400).json({ error: 'Produto inválido.' });
    const database = requireDatabase();
    const product = await database.query('SELECT 1 FROM produtos WHERE id_produto = $1 AND ativo = TRUE', [productId]);
    if (!product.rowCount) return response.status(404).json({ error: 'Produto não encontrado.' });
    await database.query('INSERT INTO favoritos (id_usuario, id_produto) VALUES ($1, $2) ON CONFLICT DO NOTHING', [request.user.id_usuario, productId]);
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});

router.delete('/:productId', async (request, response, next) => {
  try {
    await requireDatabase().query('DELETE FROM favoritos WHERE id_usuario = $1 AND id_produto = $2', [request.user.id_usuario, Number(request.params.productId)]);
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;