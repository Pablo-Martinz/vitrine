const orderByOptions = {
  'price-asc': 'COALESCE(p.preco_promocional, p.preco) ASC',
  'price-desc': 'COALESCE(p.preco_promocional, p.preco) DESC',
  rating: 'nota_media DESC NULLS LAST',
  popularity: 'total_avaliacoes DESC NULLS LAST',
  featured: 'p.destaque DESC, p.criado_em DESC',
};

export async function listProducts(database, { search = '', category, brand, minPrice, maxPrice, offers = false, sort = 'featured', page = 1, limit = 24 }) {
  const values = [];
  const conditions = ['p.ativo = TRUE', 'c.ativa = TRUE'];
  if (search.trim()) {
    values.push(`%${search.trim()}%`);
    conditions.push(`(p.nome ILIKE $${values.length} OR COALESCE(m.nome, '') ILIKE $${values.length})`);
  }
  if (category) {
    values.push(category);
    conditions.push(`c.slug = $${values.length}`);
  }
  if (brand) {
    values.push(brand);
    conditions.push(`LOWER(m.nome) = LOWER($${values.length})`);
  }
  if (minPrice !== undefined) {
    values.push(minPrice);
    conditions.push(`COALESCE(p.preco_promocional, p.preco) >= $${values.length}`);
  }
  if (maxPrice !== undefined) {
    values.push(maxPrice);
    conditions.push(`COALESCE(p.preco_promocional, p.preco) <= $${values.length}`);
  }
  if (offers) conditions.push('p.preco_promocional IS NOT NULL');
  const whereClause = conditions.join(' AND ');
  const totalResult = await database.query(`
    SELECT COUNT(*)::int AS total FROM produtos p
    JOIN categorias c ON c.id_categoria = p.id_categoria
    LEFT JOIN marcas m ON m.id_marca = p.id_marca
    WHERE ${whereClause}
  `, values);
  const total = totalResult.rows[0].total;
  const paginationValues = [...values, limit, (page - 1) * limit];
  const { rows } = await database.query(`
    SELECT p.id_produto AS id, p.nome AS name,
           COALESCE(m.nome, 'Vendedor Vitrine') AS brand,
           p.slug, p.descricao AS description,
           c.nome AS category, c.slug AS "categorySlug",
           p.preco AS price, p.preco_promocional AS "promoPrice",
           COALESCE(r.nota_media, 0)::float AS rating,
           COALESCE(r.total_avaliacoes, 0)::int AS "reviewCount",
           COALESCE(i.url, '') AS image,
           COALESCE(e.estoque_disponivel, 0)::int AS "availableStock",
           COALESCE(v.variations, '[]'::json) AS variations,
           6 AS installments
    FROM produtos p
    JOIN categorias c ON c.id_categoria = p.id_categoria
    LEFT JOIN marcas m ON m.id_marca = p.id_marca
    LEFT JOIN LATERAL (
      SELECT ip.url FROM imagens_produtos ip
      WHERE ip.id_produto = p.id_produto
      ORDER BY ip.imagem_principal DESC, ip.ordem ASC, ip.id_imagem ASC LIMIT 1
    ) i ON TRUE
    LEFT JOIN LATERAL (
      SELECT AVG(a.nota)::float AS nota_media, COUNT(*)::int AS total_avaliacoes
      FROM avaliacoes a WHERE a.id_produto = p.id_produto AND a.aprovado = TRUE
    ) r ON TRUE
    LEFT JOIN LATERAL (
      SELECT SUM(GREATEST(e.quantidade - e.quantidade_reservada, 0)) AS estoque_disponivel
      FROM variacoes_produtos v JOIN estoque e ON e.id_variacao = v.id_variacao
      WHERE v.id_produto = p.id_produto AND v.ativa = TRUE
    ) e ON TRUE
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object(
        'id', v.id_variacao, 'sku', v.sku, 'name', COALESCE(v.nome_variacao, 'Padrão'),
        'color', v.cor, 'size', v.tamanho, 'attributes', v.atributos,
        'priceAdditional', v.preco_adicional,
        'stock', GREATEST(COALESCE(s.quantidade - s.quantidade_reservada, 0), 0)
      ) ORDER BY v.id_variacao) AS variations
      FROM variacoes_produtos v LEFT JOIN estoque s ON s.id_variacao = v.id_variacao
      WHERE v.id_produto = p.id_produto AND v.ativa = TRUE
    ) v ON TRUE
    WHERE ${whereClause}
    ORDER BY ${orderByOptions[sort] || orderByOptions.featured}, p.id_produto DESC
    LIMIT $${paginationValues.length - 1} OFFSET $${paginationValues.length}
  `, paginationValues);
  return {
    items: rows.map(row => ({ ...row, price: Number(row.price), promoPrice: row.promoPrice === null ? null : Number(row.promoPrice) })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function findProductBySlug(database, slug) {
  const { rows } = await database.query(`
    SELECT p.id_produto AS id, p.nome AS name, p.slug, p.descricao AS description,
           p.especificacoes AS specifications, p.preco AS price,
           p.preco_promocional AS "promoPrice", p.peso AS "weightKg",
           c.nome AS category, c.slug AS "categorySlug",
           COALESCE(m.nome, 'Vendedor Vitrine') AS brand,
           COALESCE(r.nota_media, 0)::float AS rating,
           COALESCE(r.total_avaliacoes, 0)::int AS "reviewCount",
           COALESCE(i.imagens, '[]'::json) AS images,
           COALESCE(v.variations, '[]'::json) AS variations
    FROM produtos p
    JOIN categorias c ON c.id_categoria = p.id_categoria
    LEFT JOIN marcas m ON m.id_marca = p.id_marca
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object('url', url, 'alt', texto_alternativo) ORDER BY imagem_principal DESC, ordem ASC) AS imagens
      FROM imagens_produtos WHERE id_produto = p.id_produto
    ) i ON TRUE
    LEFT JOIN LATERAL (
      SELECT AVG(nota)::float AS nota_media, COUNT(*)::int AS total_avaliacoes
      FROM avaliacoes WHERE id_produto = p.id_produto AND aprovado = TRUE
    ) r ON TRUE
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object(
        'id', v.id_variacao, 'sku', v.sku, 'name', COALESCE(v.nome_variacao, 'Padrão'),
        'color', v.cor, 'size', v.tamanho, 'attributes', v.atributos,
        'priceAdditional', v.preco_adicional,
        'stock', GREATEST(COALESCE(e.quantidade - e.quantidade_reservada, 0), 0)
      ) ORDER BY v.id_variacao) AS variations
      FROM variacoes_produtos v LEFT JOIN estoque e ON e.id_variacao = v.id_variacao
      WHERE v.id_produto = p.id_produto AND v.ativa = TRUE
    ) v ON TRUE
    WHERE p.slug = $1 AND p.ativo = TRUE AND c.ativa = TRUE
    LIMIT 1
  `, [slug]);
  if (!rows[0]) return null;
  return { ...rows[0], price: Number(rows[0].price), promoPrice: rows[0].promoPrice === null ? null : Number(rows[0].promoPrice) };
}