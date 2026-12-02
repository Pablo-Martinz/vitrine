import { requireDatabase } from '../database/pool.js';

export async function dashboard(_request, response, next) {
  try {
    const database = requireDatabase();
    const [metrics, sales, lowStock, topProducts] = await Promise.all([
      database.query(`
        SELECT
          COALESCE(SUM(total) FILTER (WHERE status IN ('pagamento_aprovado','em_separacao','enviado','entregue')), 0) AS revenue,
          COUNT(*) FILTER (WHERE criado_em >= CURRENT_DATE)::int AS orders_today,
          (SELECT COUNT(*)::int FROM usuarios WHERE tipo = 'cliente' AND ativo = TRUE) AS customers,
          (SELECT COUNT(*)::int FROM produtos WHERE ativo = TRUE) AS active_products
        FROM pedidos`),
      database.query(`
        SELECT d.dia::date AS date, COALESCE(SUM(p.total), 0) AS revenue
        FROM generate_series(CURRENT_DATE - 29, CURRENT_DATE, INTERVAL '1 day') d(dia)
        LEFT JOIN pedidos p ON p.criado_em::date = d.dia::date
          AND p.status IN ('pagamento_aprovado','em_separacao','enviado','entregue')
        GROUP BY d.dia ORDER BY d.dia`),
      database.query(`
        SELECT p.id_produto AS id, p.nome AS name, v.sku,
               GREATEST(e.quantidade - e.quantidade_reservada, 0)::int AS available,
               e.estoque_minimo AS minimum
        FROM estoque e JOIN variacoes_produtos v ON v.id_variacao = e.id_variacao
        JOIN produtos p ON p.id_produto = v.id_produto
        WHERE v.ativa = TRUE AND p.ativo = TRUE
          AND e.quantidade - e.quantidade_reservada <= e.estoque_minimo
        ORDER BY available ASC LIMIT 12`),
      database.query(`
        SELECT p.nome AS name, SUM(ip.quantidade)::int AS units,
               SUM(ip.subtotal)::numeric(12,2) AS revenue
        FROM itens_pedido ip JOIN pedidos o ON o.id_pedido = ip.id_pedido
        JOIN variacoes_produtos v ON v.id_variacao = ip.id_variacao
        JOIN produtos p ON p.id_produto = v.id_produto
        WHERE o.status IN ('pagamento_aprovado','em_separacao','enviado','entregue')
          AND o.criado_em >= CURRENT_DATE - INTERVAL '29 days'
        GROUP BY p.id_produto ORDER BY units DESC LIMIT 10`),
    ]);
    const totals = metrics.rows[0];
    return response.json({
      revenue: Number(totals.revenue), ordersToday: totals.orders_today,
      customers: totals.customers, activeProducts: totals.active_products,
      salesByDay: sales.rows.map(item => ({ date: item.date, revenue: Number(item.revenue) })),
      lowStock: lowStock.rows,
      topProducts: topProducts.rows.map(item => ({ ...item, revenue: Number(item.revenue) })),
    });
  } catch (error) { return next(error); }
}

export async function listAdminProducts(_request, response, next) {
  try {
    const { rows } = await requireDatabase().query(`
      SELECT p.id_produto AS id, p.nome AS name, p.slug, p.preco AS price,
             p.preco_promocional AS "promoPrice", p.ativo AS active,
             p.destaque AS featured, c.nome AS category, m.nome AS brand,
             COALESCE(SUM(GREATEST(e.quantidade - e.quantidade_reservada, 0)), 0)::int AS stock,
             COALESCE(json_agg(json_build_object(
               'id',v.id_variacao,'sku',v.sku,
               'stock',GREATEST(COALESCE(e.quantidade - e.quantidade_reservada,0),0),
               'color',v.cor,'size',v.tamanho
             ) ORDER BY v.id_variacao) FILTER (WHERE v.id_variacao IS NOT NULL), '[]'::json) AS variations
      FROM produtos p JOIN categorias c ON c.id_categoria = p.id_categoria
      LEFT JOIN marcas m ON m.id_marca = p.id_marca
      LEFT JOIN variacoes_produtos v ON v.id_produto = p.id_produto AND v.ativa = TRUE
      LEFT JOIN estoque e ON e.id_variacao = v.id_variacao
      GROUP BY p.id_produto,c.nome,m.nome ORDER BY p.criado_em DESC LIMIT 200`);
    return response.json(rows);
  } catch (error) { return next(error); }
}

export async function createProduct(request, response, next) {
  const database = requireDatabase();
  const client = await database.connect();
  try {
    const product = request.validatedBody;
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO produtos (id_categoria,id_marca,nome,slug,descricao,especificacoes,preco,preco_promocional,peso,destaque)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10) RETURNING id_produto`,
      [product.id_categoria, product.id_marca ?? null, product.nome, product.slug, product.descricao || null,
        JSON.stringify(product.especificacoes), product.preco, product.preco_promocional ?? null, product.peso, product.destaque],
    );
    const productId = result.rows[0].id_produto;
    for (const [index, url] of product.imagens.entries()) {
      await client.query(
        'INSERT INTO imagens_produtos (id_produto,url,texto_alternativo,imagem_principal,ordem) VALUES ($1,$2,$3,$4,$5)',
        [productId, url, product.nome, index === 0, index],
      );
    }
    for (const variation of product.variacoes) {
      const variant = await client.query(
        `INSERT INTO variacoes_produtos (id_produto,sku,nome_variacao,cor,tamanho,atributos,preco_adicional)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7) RETURNING id_variacao`,
        [productId, variation.sku, variation.nome_variacao || null, variation.cor || null, variation.tamanho || null,
          JSON.stringify(variation.atributos), variation.preco_adicional],
      );
      await client.query('INSERT INTO estoque (id_variacao,quantidade) VALUES ($1,$2)', [variant.rows[0].id_variacao, variation.quantidade]);
      if (variation.quantidade > 0) {
        await client.query(
          `INSERT INTO movimentacoes_estoque (id_variacao,tipo,quantidade,motivo,id_usuario)
           VALUES ($1,'entrada',$2,'Estoque inicial do produto',$3)`,
          [variant.rows[0].id_variacao, variation.quantidade, request.user.id_usuario],
        );
      }
    }
    await client.query('COMMIT');
    return response.status(201).json({ id: productId, slug: product.slug });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') return response.status(409).json({ error: 'Slug ou SKU já cadastrado.' });
    return next(error);
  } finally { client.release(); }
}

export async function updateProduct(request, response, next) {
  const columns = { nome: 'nome', descricao: 'descricao', preco: 'preco', preco_promocional: 'preco_promocional', ativo: 'ativo', destaque: 'destaque' };
  const entries = Object.entries(request.validatedBody);
  const values = [Number(request.params.productId)];
  const updates = entries.map(([key, value]) => {
    values.push(value);
    return `${columns[key]} = $${values.length}`;
  });
  try {
    const { rows } = await requireDatabase().query(
      `UPDATE produtos SET ${updates.join(', ')}, atualizado_em = CURRENT_TIMESTAMP
       WHERE id_produto = $1 RETURNING id_produto AS id, nome AS name, ativo AS active`, values,
    );
    if (!rows[0]) return response.status(404).json({ error: 'Produto não encontrado.' });
    return response.json(rows[0]);
  } catch (error) { return next(error); }
}

export async function adjustStock(request, response, next) {
  const database = requireDatabase();
  const client = await database.connect();
  try {
    const variationId = Number(request.params.variationId);
    const { tipo, quantidade, motivo } = request.validatedBody;
    await client.query('BEGIN');
    const stock = await client.query('SELECT quantidade, quantidade_reservada FROM estoque WHERE id_variacao = $1 FOR UPDATE', [variationId]);
    if (!stock.rows[0]) { await client.query('ROLLBACK'); return response.status(404).json({ error: 'Variação sem registro de estoque.' }); }
    const current = Number(stock.rows[0].quantidade);
    const reserved = Number(stock.rows[0].quantidade_reservada);
    const next = tipo === 'entrada' ? current + quantidade : tipo === 'saida' ? current - quantidade : quantidade;
    if (next < reserved || next < 0) { await client.query('ROLLBACK'); return response.status(409).json({ error: 'Ajuste não pode ficar abaixo da quantidade reservada.' }); }
    await client.query('UPDATE estoque SET quantidade = $2, atualizado_em = CURRENT_TIMESTAMP WHERE id_variacao = $1', [variationId, next]);
    await client.query(
      'INSERT INTO movimentacoes_estoque (id_variacao,tipo,quantidade,motivo,id_usuario) VALUES ($1,$2,$3,$4,$5)',
      [variationId, tipo, quantidade, motivo, request.user.id_usuario],
    );
    await client.query('COMMIT');
    return response.json({ id_variacao: variationId, quantidade: next, quantidade_reservada: reserved });
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); return next(error); }
  finally { client.release(); }
}

export async function listUsers(_request, response, next) {
  try {
    const { rows } = await requireDatabase().query(
      `SELECT id_usuario AS id,nome,sobrenome,email,telefone,tipo,ativo,criado_em
       FROM usuarios ORDER BY criado_em DESC LIMIT 250`,
    );
    return response.json(rows);
  } catch (error) { return next(error); }
}

export async function updateUser(request, response, next) {
  if (Number(request.params.userId) === Number(request.user.id_usuario) && request.validatedBody.tipo && request.validatedBody.tipo !== 'admin') {
    return response.status(400).json({ error: 'Não é possível remover seu próprio acesso administrativo.' });
  }
  const changes = request.validatedBody;
  const values = [Number(request.params.userId)];
  const assignments = Object.entries(changes).map(([field, value]) => {
    values.push(value);
    return `${field} = $${values.length}`;
  });
  try {
    const { rows } = await requireDatabase().query(
      `UPDATE usuarios SET ${assignments.join(', ')}, atualizado_em = CURRENT_TIMESTAMP
       WHERE id_usuario = $1 RETURNING id_usuario AS id,nome,email,tipo,ativo`, values,
    );
    if (!rows[0]) return response.status(404).json({ error: 'Usuário não encontrado.' });
    return response.json(rows[0]);
  } catch (error) { return next(error); }
}

export async function listPayments(_request, response, next) {
  try {
    const { rows } = await requireDatabase().query(
      `SELECT pg.id_pagamento AS id,pg.id_pedido,p.codigo_pedido AS order_code,
              pg.metodo,pg.valor,pg.status,pg.parcelas,pg.pago_em,pg.criado_em
       FROM pagamentos pg JOIN pedidos p ON p.id_pedido = pg.id_pedido
       ORDER BY pg.criado_em DESC LIMIT 200`,
    );
    return response.json(rows.map(row => ({ ...row, valor: Number(row.valor) })));
  } catch (error) { return next(error); }
}

export async function listCoupons(_request, response, next) {
  try {
    const { rows } = await requireDatabase().query(
      `SELECT id_cupom AS id,codigo,tipo,valor,valor_minimo,desconto_maximo,
              limite_uso,limite_por_usuario,usos_realizados,inicio,validade,ativo
       FROM cupons ORDER BY id_cupom DESC LIMIT 200`,
    );
    return response.json(rows);
  } catch (error) { return next(error); }
}

export async function createCoupon(request, response, next) {
  try {
    const coupon = request.validatedBody;
    const { rows } = await requireDatabase().query(
      `INSERT INTO cupons (codigo,tipo,valor,valor_minimo,desconto_maximo,limite_uso,limite_por_usuario,inicio,validade,ativo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id_cupom AS id,codigo,tipo,valor,ativo`,
      [coupon.codigo,coupon.tipo,coupon.valor,coupon.valor_minimo,coupon.desconto_maximo ?? null,
        coupon.limite_uso ?? null,coupon.limite_por_usuario,coupon.inicio ?? null,coupon.validade ?? null,coupon.ativo],
    );
    return response.status(201).json(rows[0]);
  } catch (error) {
    if (error.code === '23505') return response.status(409).json({ error: 'Código de cupom já cadastrado.' });
    return next(error);
  }
}

export async function updateCoupon(request, response, next) {
  try {
    const { rows } = await requireDatabase().query(
      'UPDATE cupons SET ativo = $2 WHERE id_cupom = $1 RETURNING id_cupom AS id,codigo,ativo',
      [Number(request.params.couponId), request.validatedBody.ativo],
    );
    if (!rows[0]) return response.status(404).json({ error: 'Cupom não encontrado.' });
    return response.json(rows[0]);
  } catch (error) { return next(error); }
}

export async function listAdminReviews(_request, response, next) {
  try {
    const { rows } = await requireDatabase().query(
      `SELECT a.id_avaliacao AS id,a.nota AS rating,a.titulo AS title,
              a.comentario AS comment,a.compra_verificada AS verified,a.aprovado AS approved,
              a.criado_em AS created_at,u.email,p.nome AS product
       FROM avaliacoes a JOIN usuarios u ON u.id_usuario = a.id_usuario
       JOIN produtos p ON p.id_produto = a.id_produto ORDER BY a.criado_em DESC LIMIT 200`,
    );
    return response.json(rows);
  } catch (error) { return next(error); }
}

export async function moderateReview(request, response, next) {
  try {
    const { rows } = await requireDatabase().query(
      'UPDATE avaliacoes SET aprovado = $2 WHERE id_avaliacao = $1 RETURNING id_avaliacao AS id,aprovado',
      [Number(request.params.reviewId), request.validatedBody.aprovado],
    );
    if (!rows[0]) return response.status(404).json({ error: 'Avaliação não encontrada.' });
    return response.json(rows[0]);
  } catch (error) { return next(error); }
}

export async function createCategory(request, response, next) {
  try {
    const category = request.validatedBody;
    const { rows } = await requireDatabase().query(
      `INSERT INTO categorias (nome,slug,descricao,id_categoria_pai,ativa)
       VALUES ($1,$2,$3,$4,$5) RETURNING id_categoria AS id,nome,slug,descricao,ativa`,
      [category.nome,category.slug,category.descricao || null,category.id_categoria_pai ?? null,category.ativa],
    );
    return response.status(201).json(rows[0]);
  } catch (error) {
    if (error.code === '23505') return response.status(409).json({ error: 'Slug de categoria já cadastrado.' });
    return next(error);
  }
}

export async function updateCategory(request, response, next) {
  const columns = { nome: 'nome', slug: 'slug', descricao: 'descricao', id_categoria_pai: 'id_categoria_pai', ativa: 'ativa' };
  const entries = Object.entries(request.validatedBody);
  const values = [Number(request.params.categoryId)];
  const assignments = entries.map(([field, value]) => { values.push(value); return `${columns[field]} = $${values.length}`; });
  try {
    const { rows } = await requireDatabase().query(
      `UPDATE categorias SET ${assignments.join(', ')} WHERE id_categoria = $1
       RETURNING id_categoria AS id,nome,slug,descricao,ativa`, values,
    );
    if (!rows[0]) return response.status(404).json({ error: 'Categoria não encontrada.' });
    return response.json(rows[0]);
  } catch (error) {
    if (error.code === '23505') return response.status(409).json({ error: 'Slug de categoria já cadastrado.' });
    return next(error);
  }
}

export async function createBrand(request, response, next) {
  try {
    const { nome, descricao, site } = request.validatedBody;
    const { rows } = await requireDatabase().query(
      `INSERT INTO marcas (nome,descricao,site) VALUES ($1,$2,$3)
       RETURNING id_marca AS id,nome,descricao,site`,
      [nome,descricao || null,site || null],
    );
    return response.status(201).json(rows[0]);
  } catch (error) {
    if (error.code === '23505') return response.status(409).json({ error: 'Marca já cadastrada.' });
    return next(error);
  }
}

export async function updateBrand(request, response, next) {
  const columns = { nome: 'nome', descricao: 'descricao', site: 'site' };
  const entries = Object.entries(request.validatedBody);
  const values = [Number(request.params.brandId)];
  const assignments = entries.map(([field, value]) => { values.push(value); return `${columns[field]} = $${values.length}`; });
  try {
    const { rows } = await requireDatabase().query(
      `UPDATE marcas SET ${assignments.join(', ')} WHERE id_marca = $1
       RETURNING id_marca AS id,nome,descricao,site`, values,
    );
    if (!rows[0]) return response.status(404).json({ error: 'Marca não encontrada.' });
    return response.json(rows[0]);
  } catch (error) {
    if (error.code === '23505') return response.status(409).json({ error: 'Marca já cadastrada.' });
    return next(error);
  }
}