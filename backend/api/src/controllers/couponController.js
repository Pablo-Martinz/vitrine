import { requireDatabase } from '../database/pool.js';

export async function validateCoupon(request, response, next) {
  try {
    const database = requireDatabase();
    const cart = await database.query(
      `SELECT COALESCE(SUM(ic.quantidade * (COALESCE(p.preco_promocional, p.preco) + v.preco_adicional)), 0) AS subtotal
       FROM carrinhos c
       JOIN itens_carrinho ic ON ic.id_carrinho = c.id_carrinho
       JOIN variacoes_produtos v ON v.id_variacao = ic.id_variacao AND v.ativa = TRUE
       JOIN produtos p ON p.id_produto = v.id_produto AND p.ativo = TRUE
       WHERE c.id_usuario = $1`,
      [request.user.id_usuario],
    );
    const subtotal = Number(cart.rows[0].subtotal);
    const result = await database.query(
      `SELECT id_cupom, codigo, tipo, valor, valor_minimo, desconto_maximo,
              limite_uso, limite_por_usuario, usos_realizados
       FROM cupons
       WHERE UPPER(codigo) = $1 AND ativo = TRUE
         AND (inicio IS NULL OR inicio <= CURRENT_TIMESTAMP)
         AND (validade IS NULL OR validade > CURRENT_TIMESTAMP)
       LIMIT 1`,
      [request.validatedBody.codigo],
    );
    const coupon = result.rows[0];
    if (!coupon) return response.status(404).json({ error: 'Cupom inexistente, inativo ou expirado.' });
    if (subtotal < Number(coupon.valor_minimo)) return response.status(400).json({ error: 'O subtotal não alcança o mínimo deste cupom.' });
    if (coupon.limite_uso !== null && coupon.usos_realizados >= coupon.limite_uso) {
      return response.status(409).json({ error: 'Este cupom atingiu o limite de utilizações.' });
    }
    const usage = await database.query(
      'SELECT COUNT(*)::int AS total FROM cupons_utilizados WHERE id_cupom = $1 AND id_usuario = $2',
      [coupon.id_cupom, request.user.id_usuario],
    );
    if (usage.rows[0].total >= coupon.limite_por_usuario) {
      return response.status(409).json({ error: 'Você já utilizou este cupom o máximo permitido.' });
    }
    let discount = coupon.tipo === 'percentual' ? subtotal * Number(coupon.valor) / 100 : Number(coupon.valor);
    if (coupon.desconto_maximo !== null) discount = Math.min(discount, Number(coupon.desconto_maximo));
    discount = Math.round(Math.min(subtotal, discount) * 100) / 100;
    return response.json({ valid: true, code: coupon.codigo, subtotal, discount });
  } catch (error) {
    return next(error);
  }
}