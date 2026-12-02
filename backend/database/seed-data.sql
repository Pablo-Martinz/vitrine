BEGIN;

INSERT INTO categorias (nome, slug, descricao) VALUES
  ('Tecnologia', 'tecnologia', 'Eletrônicos e acessórios'),
  ('Casa', 'casa', 'Produtos para casa e decoração'),
  ('Moda', 'moda', 'Moda e acessórios'),
  ('Esportes', 'esportes', 'Esportes e atividades ao ar livre'),
  ('Beleza', 'beleza', 'Beleza e cuidados pessoais')
ON CONFLICT (slug) DO UPDATE SET nome = EXCLUDED.nome, ativa = TRUE;

INSERT INTO marcas (nome) VALUES
  ('SONORA'), ('CASA CLARA'), ('NORTE'), ('TEMPO STUDIO'), ('VIVA'),
  ('RUN CLUB'), ('ÓTICA AMORA'), ('BOTÂNICA')
ON CONFLICT (nome) DO NOTHING;

INSERT INTO cupons (codigo, tipo, valor, valor_minimo, desconto_maximo, limite_uso, limite_por_usuario, validade, ativo)
VALUES ('DEMO10', 'percentual', 10, 100, 50, 500, 1, CURRENT_TIMESTAMP + INTERVAL '365 days', TRUE)
ON CONFLICT (codigo) DO UPDATE SET
  tipo = EXCLUDED.tipo,
  valor = EXCLUDED.valor,
  valor_minimo = EXCLUDED.valor_minimo,
  desconto_maximo = EXCLUDED.desconto_maximo,
  limite_uso = EXCLUDED.limite_uso,
  limite_por_usuario = EXCLUDED.limite_por_usuario,
  validade = EXCLUDED.validade,
  ativo = TRUE;

INSERT INTO produtos (id_categoria, id_marca, nome, slug, descricao, preco, preco_promocional, peso, ativo, destaque)
SELECT c.id_categoria, m.id_marca, d.nome, d.slug, d.descricao, d.preco, d.promocional, d.peso, TRUE, d.destaque
FROM (VALUES
  ('tecnologia','SONORA','Fone Pulse Pro sem fio','fone-pulse-pro','Fone sem fio com áudio imersivo e estojo compacto.',279.00,219.00,0.250,TRUE),
  ('casa','CASA CLARA','Luminária Arco de mesa','luminaria-arco-mesa','Luminária de mesa para ambientes contemporâneos.',189.90,149.90,1.100,FALSE),
  ('moda','NORTE','Mochila Everyday 20L','mochila-everyday-20l','Mochila urbana com compartimento acolchoado.',249.90,NULL,0.700,FALSE),
  ('tecnologia','TEMPO STUDIO','Smartwatch Active S2','smartwatch-active-s2','Relógio inteligente com monitoramento de atividades.',499.90,379.90,0.180,TRUE),
  ('esportes','VIVA','Garrafa térmica Flow 750ml','garrafa-flow-750','Garrafa térmica reutilizável de aço inox.',119.90,89.90,0.400,FALSE),
  ('esportes','RUN CLUB','Tênis Urban Flow','tenis-urban-flow','Tênis leve para corrida e uso diário.',499.90,324.90,0.650,TRUE),
  ('moda','TEMPO STUDIO','Relógio Minimal','relogio-minimal','Relógio de pulso minimalista.',269.90,189.90,0.120,FALSE),
  ('moda','ÓTICA AMORA','Óculos solar Terra','oculos-solar-terra','Óculos de sol com proteção UV.',199.90,NULL,0.080,FALSE),
  ('beleza','BOTÂNICA','Kit skincare essencial','kit-skincare-essencial','Kit diário de cuidados faciais.',159.90,129.90,0.350,FALSE),
  ('casa','CASA CLARA','Vaso orgânico em cerâmica','vaso-organico-ceramica','Vaso artesanal em cerâmica.',139.90,NULL,1.200,FALSE),
  ('tecnologia','SONORA','Caixa de som Mini Beat','caixa-mini-beat','Caixa portátil sem fio.',229.00,179.00,0.420,FALSE),
  ('moda','NORTE','Bolsa tiracolo Aurora','bolsa-tiracolo-aurora','Bolsa compacta para uso diário.',219.90,189.90,0.300,FALSE)
) AS d(category_slug, brand_name, nome, slug, descricao, preco, promocional, peso, destaque)
JOIN categorias c ON c.slug = d.category_slug
JOIN marcas m ON m.nome = d.brand_name
ON CONFLICT (slug) DO UPDATE SET
  nome = EXCLUDED.nome,
  id_categoria = EXCLUDED.id_categoria,
  id_marca = EXCLUDED.id_marca,
  descricao = EXCLUDED.descricao,
  preco = EXCLUDED.preco,
  preco_promocional = EXCLUDED.preco_promocional,
  peso = EXCLUDED.peso,
  ativo = TRUE,
  destaque = EXCLUDED.destaque;

DELETE FROM imagens_produtos WHERE id_produto IN (
  SELECT id_produto FROM produtos WHERE slug IN (
    'fone-pulse-pro','luminaria-arco-mesa','mochila-everyday-20l','smartwatch-active-s2',
    'garrafa-flow-750','tenis-urban-flow','relogio-minimal','oculos-solar-terra',
    'kit-skincare-essencial','vaso-organico-ceramica','caixa-mini-beat','bolsa-tiracolo-aurora'
  )
);

INSERT INTO imagens_produtos (id_produto, url, texto_alternativo, imagem_principal, ordem)
SELECT p.id_produto, d.url, p.nome, TRUE, 0
FROM (VALUES
  ('fone-pulse-pro','https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?auto=format&fit=crop&w=700&q=82'),
  ('luminaria-arco-mesa','https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=700&q=82'),
  ('mochila-everyday-20l','https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=82'),
  ('smartwatch-active-s2','https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=82'),
  ('garrafa-flow-750','https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=700&q=82'),
  ('tenis-urban-flow','https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=82'),
  ('relogio-minimal','https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=82'),
  ('oculos-solar-terra','https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=700&q=82'),
  ('kit-skincare-essencial','https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=700&q=82'),
  ('vaso-organico-ceramica','https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=700&q=82'),
  ('caixa-mini-beat','https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=700&q=82'),
  ('bolsa-tiracolo-aurora','https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=700&q=82')
) AS d(slug, url)
JOIN produtos p ON p.slug = d.slug;

INSERT INTO variacoes_produtos (id_produto, sku, nome_variacao, cor, tamanho, atributos, ativa)
SELECT p.id_produto, d.sku, d.nome_variacao, d.cor, d.tamanho, d.atributos::jsonb, TRUE
FROM (VALUES
  ('fone-pulse-pro','VT-FONE-PULSE-PRETO','Preto','Preto',NULL,'{}'),
  ('fone-pulse-pro','VT-FONE-PULSE-BRANCO','Branco','Branco',NULL,'{}'),
  ('luminaria-arco-mesa','VT-LUMINARIA-ARCO-PRETO','Preta','Preto',NULL,'{}'),
  ('mochila-everyday-20l','VT-MOCHILA-EVERYDAY-UN','Único',NULL,NULL,'{}'),
  ('smartwatch-active-s2','VT-SMART-ACTIVE-PRETO','Preto','Preto',NULL,'{}'),
  ('garrafa-flow-750','VT-GARRAFA-FLOW-VERDE','Verde','Verde',NULL,'{}'),
  ('tenis-urban-flow','VT-TENIS-URBAN-38','38',NULL,'38','{}'),
  ('tenis-urban-flow','VT-TENIS-URBAN-39','39',NULL,'39','{}'),
  ('tenis-urban-flow','VT-TENIS-URBAN-40','40',NULL,'40','{}'),
  ('tenis-urban-flow','VT-TENIS-URBAN-41','41',NULL,'41','{}'),
  ('relogio-minimal','VT-RELOGIO-MINIMAL-PRATA','Prata','Prata',NULL,'{}'),
  ('oculos-solar-terra','VT-OCULOS-TERRA-TARTARUGA','Tartaruga','Tartaruga',NULL,'{}'),
  ('kit-skincare-essencial','VT-SKINCARE-ESSENCIAL-UN','Único',NULL,NULL,'{}'),
  ('vaso-organico-ceramica','VT-VASO-ORGANICO-AREIA','Areia','Areia',NULL,'{}'),
  ('caixa-mini-beat','VT-CAIXA-MINI-BEAT-PRETA','Preta','Preto',NULL,'{}'),
  ('bolsa-tiracolo-aurora','VT-BOLSA-AURORA-VERDE','Verde','Verde',NULL,'{}')
) AS d(slug, sku, nome_variacao, cor, tamanho, atributos)
JOIN produtos p ON p.slug = d.slug
ON CONFLICT (sku) DO UPDATE SET
  id_produto = EXCLUDED.id_produto,
  nome_variacao = EXCLUDED.nome_variacao,
  cor = EXCLUDED.cor,
  tamanho = EXCLUDED.tamanho,
  atributos = EXCLUDED.atributos,
  ativa = TRUE;

INSERT INTO estoque (id_variacao, quantidade, quantidade_reservada, estoque_minimo)
SELECT v.id_variacao, 20, 0, 3
FROM variacoes_produtos v
WHERE v.sku LIKE 'VT-%'
ON CONFLICT (id_variacao) DO UPDATE SET
  quantidade = EXCLUDED.quantidade,
  quantidade_reservada = 0,
  estoque_minimo = EXCLUDED.estoque_minimo,
  atualizado_em = CURRENT_TIMESTAMP;

COMMIT;