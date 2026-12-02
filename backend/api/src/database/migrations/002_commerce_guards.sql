CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_email_lower
    ON usuarios (LOWER(email));

CREATE UNIQUE INDEX IF NOT EXISTS idx_pagamentos_transacao_unica
    ON pagamentos (codigo_transacao)
    WHERE codigo_transacao IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_transacoes_gateway_unica
    ON transacoes_pagamento (identificador_gateway)
    WHERE identificador_gateway IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cupons_utilizados_por_pedido
    ON cupons_utilizados (id_cupom, id_usuario, id_pedido)
    WHERE id_pedido IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_variacoes_produto_ativas
    ON variacoes_produtos (id_produto, ativa);

CREATE INDEX IF NOT EXISTS idx_estoque_disponivel
    ON estoque (id_variacao, quantidade, quantidade_reservada);

CREATE INDEX IF NOT EXISTS idx_cupons_codigo_ativo
    ON cupons (codigo, ativo);

CREATE INDEX IF NOT EXISTS idx_pedidos_usuario_criado
    ON pedidos (id_usuario, criado_em DESC);