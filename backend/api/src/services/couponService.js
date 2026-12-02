const roundMoney = value => Math.round((value + Number.EPSILON) * 100) / 100;

export async function reserveCoupon(client, { code, userId, subtotal, orderId }) {
  if (!code) return { couponId: null, discount: 0 };
  const normalizedCode = code.trim().toUpperCase();
  const { rows } = await client.query(
    `SELECT id_cupom, tipo, valor, valor_minimo, desconto_maximo,
            limite_uso, limite_por_usuario, usos_realizados
     FROM cupons
     WHERE UPPER(codigo) = $1 AND ativo = TRUE
       AND (inicio IS NULL OR inicio <= CURRENT_TIMESTAMP)
       AND (validade IS NULL OR validade > CURRENT_TIMESTAMP)
     FOR UPDATE`,
    [normalizedCode],
  );
  const coupon = rows[0];
  if (!coupon) throw Object.assign(new Error('Cupom inexistente, inativo ou expirado.'), { status: 400 });
  if (subtotal < Number(coupon.valor_minimo)) throw Object.assign(new Error('O subtotal não alcança o mínimo deste cupom.'), { status: 400 });
  if (coupon.limite_uso !== null && coupon.usos_realizados >= coupon.limite_uso) {
    throw Object.assign(new Error('Este cupom atingiu o limite de utilizações.'), { status: 409 });
  }
  const usage = await client.query(
    'SELECT COUNT(*)::int AS total FROM cupons_utilizados WHERE id_cupom = $1 AND id_usuario = $2',
    [coupon.id_cupom, userId],
  );
  if (usage.rows[0].total >= coupon.limite_por_usuario) {
    throw Object.assign(new Error('Você já utilizou este cupom o máximo permitido.'), { status: 409 });
  }
  let discount = coupon.tipo === 'percentual' ? subtotal * Number(coupon.valor) / 100 : Number(coupon.valor);
  if (coupon.desconto_maximo !== null) discount = Math.min(discount, Number(coupon.desconto_maximo));
  discount = roundMoney(Math.min(subtotal, discount));
  await client.query('UPDATE cupons SET usos_realizados = usos_realizados + 1 WHERE id_cupom = $1', [coupon.id_cupom]);
  return { couponId: coupon.id_cupom, discount, orderId };
}