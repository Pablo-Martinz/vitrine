
CREATE TABLE usuarios (
    id_usuario BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    sobrenome VARCHAR(120),
    email VARCHAR(150) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    telefone VARCHAR(20),
    data_nascimento DATE,
    tipo VARCHAR(20) NOT NULL DEFAULT 'cliente'
        CHECK (tipo IN ('cliente', 'admin', 'vendedor')),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE enderecos (
    id_endereco BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    nome_destinatario VARCHAR(150) NOT NULL,
    cep VARCHAR(10) NOT NULL,
    rua VARCHAR(150) NOT NULL,
    numero VARCHAR(20),
    complemento VARCHAR(100),
    bairro VARCHAR(100),
    cidade VARCHAR(100) NOT NULL,
    estado CHAR(2) NOT NULL,
    pais VARCHAR(60) NOT NULL DEFAULT 'Brasil',
    principal BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categorias (
    id_categoria BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    descricao TEXT,
    id_categoria_pai BIGINT REFERENCES categorias(id_categoria) ON DELETE SET NULL,
    ativa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE marcas (
    id_marca BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(100) NOT NULL UNIQUE,
    descricao TEXT,
    site VARCHAR(255)
);

CREATE TABLE produtos (
    id_produto BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_categoria BIGINT NOT NULL REFERENCES categorias(id_categoria),
    id_marca BIGINT REFERENCES marcas(id_marca) ON DELETE SET NULL,
    nome VARCHAR(180) NOT NULL,
    slug VARCHAR(200) NOT NULL UNIQUE,
    descricao TEXT,
    especificacoes JSONB,
    preco NUMERIC(12,2) NOT NULL CHECK (preco >= 0),
    preco_promocional NUMERIC(12,2)
        CHECK (preco_promocional IS NULL OR preco_promocional >= 0),
    peso NUMERIC(10,3) NOT NULL DEFAULT 0 CHECK (peso >= 0),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    destaque BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (preco_promocional IS NULL OR preco_promocional < preco)
);

CREATE TABLE imagens_produtos (
    id_imagem BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_produto BIGINT NOT NULL REFERENCES produtos(id_produto) ON DELETE CASCADE,
    url VARCHAR(500) NOT NULL,
    texto_alternativo VARCHAR(200),
    imagem_principal BOOLEAN NOT NULL DEFAULT FALSE,
    ordem INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE variacoes_produtos (
    id_variacao BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_produto BIGINT NOT NULL REFERENCES produtos(id_produto) ON DELETE CASCADE,
    sku VARCHAR(80) NOT NULL UNIQUE,
    nome_variacao VARCHAR(150),
    cor VARCHAR(50),
    tamanho VARCHAR(30),
    atributos JSONB,
    preco_adicional NUMERIC(12,2) NOT NULL DEFAULT 0,
    ativa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE estoque (
    id_estoque BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_variacao BIGINT NOT NULL UNIQUE REFERENCES variacoes_produtos(id_variacao),
    quantidade INTEGER NOT NULL DEFAULT 0 CHECK (quantidade >= 0),
    quantidade_reservada INTEGER NOT NULL DEFAULT 0 CHECK (quantidade_reservada >= 0),
    estoque_minimo INTEGER NOT NULL DEFAULT 5 CHECK (estoque_minimo >= 0),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (quantidade_reservada <= quantidade)
);

CREATE TABLE movimentacoes_estoque (
    id_movimentacao BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_variacao BIGINT NOT NULL REFERENCES variacoes_produtos(id_variacao),
    tipo VARCHAR(30) NOT NULL CHECK (tipo IN (
        'entrada', 'saida', 'ajuste', 'devolucao', 'reserva', 'cancelamento_reserva'
    )),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    motivo VARCHAR(255),
    id_usuario BIGINT REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE carrinhos (
    id_carrinho BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT NOT NULL UNIQUE REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE itens_carrinho (
    id_item BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_carrinho BIGINT NOT NULL REFERENCES carrinhos(id_carrinho) ON DELETE CASCADE,
    id_variacao BIGINT NOT NULL REFERENCES variacoes_produtos(id_variacao),
    quantidade INTEGER NOT NULL DEFAULT 1 CHECK (quantidade > 0),
    adicionado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id_carrinho, id_variacao)
);

CREATE TABLE cupons (
    id_cupom BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('percentual', 'valor_fixo')),
    valor NUMERIC(12,2) NOT NULL CHECK (valor > 0),
    valor_minimo NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (valor_minimo >= 0),
    desconto_maximo NUMERIC(12,2) CHECK (desconto_maximo IS NULL OR desconto_maximo >= 0),
    limite_uso INTEGER CHECK (limite_uso IS NULL OR limite_uso > 0),
    limite_por_usuario INTEGER NOT NULL DEFAULT 1 CHECK (limite_por_usuario > 0),
    usos_realizados INTEGER NOT NULL DEFAULT 0 CHECK (usos_realizados >= 0),
    inicio TIMESTAMPTZ,
    validade TIMESTAMPTZ,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (validade IS NULL OR inicio IS NULL OR validade > inicio)
);

CREATE TABLE pedidos (
    id_pedido BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo_pedido VARCHAR(40) NOT NULL UNIQUE,
    id_usuario BIGINT NOT NULL REFERENCES usuarios(id_usuario),
    id_cupom BIGINT REFERENCES cupons(id_cupom) ON DELETE SET NULL,
    nome_destinatario VARCHAR(150) NOT NULL,
    cep VARCHAR(10) NOT NULL,
    rua VARCHAR(150) NOT NULL,
    numero VARCHAR(20),
    complemento VARCHAR(100),
    bairro VARCHAR(100),
    cidade VARCHAR(100) NOT NULL,
    estado CHAR(2) NOT NULL,
    subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    desconto NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (desconto >= 0),
    frete NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (frete >= 0),
    total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    status VARCHAR(30) NOT NULL DEFAULT 'aguardando_pagamento'
        CHECK (status IN (
            'aguardando_pagamento', 'pagamento_aprovado', 'em_separacao',
            'enviado', 'entregue', 'cancelado', 'reembolsado'
        )),
    observacao TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE itens_pedido (
    id_item BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL REFERENCES pedidos(id_pedido) ON DELETE CASCADE,
    id_variacao BIGINT NOT NULL REFERENCES variacoes_produtos(id_variacao),
    nome_produto VARCHAR(180) NOT NULL,
    sku VARCHAR(80) NOT NULL,
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    preco_unitario NUMERIC(12,2) NOT NULL CHECK (preco_unitario >= 0),
    desconto NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (desconto >= 0),
    subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0)
);

CREATE TABLE cupons_utilizados (
    id_utilizacao BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_cupom BIGINT NOT NULL REFERENCES cupons(id_cupom),
    id_usuario BIGINT NOT NULL REFERENCES usuarios(id_usuario),
    id_pedido BIGINT REFERENCES pedidos(id_pedido) ON DELETE SET NULL,
    utilizado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE historico_pedidos (
    id_historico BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL REFERENCES pedidos(id_pedido) ON DELETE CASCADE,
    status_anterior VARCHAR(40),
    novo_status VARCHAR(40) NOT NULL,
    observacao VARCHAR(255),
    alterado_por BIGINT REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pagamentos (
    id_pagamento BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL REFERENCES pedidos(id_pedido),
    metodo VARCHAR(30) NOT NULL CHECK (metodo IN (
        'pix', 'cartao_credito', 'cartao_debito', 'boleto'
    )),
    valor NUMERIC(12,2) NOT NULL CHECK (valor > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'pendente'
        CHECK (status IN ('pendente', 'processando', 'aprovado', 'recusado', 'estornado')),
    codigo_transacao VARCHAR(150),
    parcelas INTEGER NOT NULL DEFAULT 1 CHECK (parcelas > 0),
    pago_em TIMESTAMPTZ,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE transacoes_pagamento (
    id_transacao BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pagamento BIGINT NOT NULL REFERENCES pagamentos(id_pagamento) ON DELETE CASCADE,
    identificador_gateway VARCHAR(200),
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('autorizacao', 'captura', 'estorno')),
    status VARCHAR(50) NOT NULL,
    resposta_gateway JSONB,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE entregas (
    id_entrega BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL UNIQUE REFERENCES pedidos(id_pedido),
    transportadora VARCHAR(100),
    codigo_rastreio VARCHAR(100),
    servico VARCHAR(100),
    valor_frete NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (valor_frete >= 0),
    status VARCHAR(30) NOT NULL DEFAULT 'aguardando'
        CHECK (status IN (
            'aguardando', 'postado', 'em_transito',
            'saiu_para_entrega', 'entregue', 'problema'
        )),
    previsao_entrega DATE,
    entregue_em TIMESTAMPTZ
);

CREATE TABLE rastreamento_entregas (
    id_rastreamento BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_entrega BIGINT NOT NULL REFERENCES entregas(id_entrega) ON DELETE CASCADE,
    status VARCHAR(100) NOT NULL,
    descricao VARCHAR(255),
    cidade VARCHAR(100),
    estado CHAR(2),
    ocorrido_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE avaliacoes (
    id_avaliacao BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT NOT NULL REFERENCES usuarios(id_usuario),
    id_produto BIGINT NOT NULL REFERENCES produtos(id_produto) ON DELETE CASCADE,
    nota SMALLINT NOT NULL CHECK (nota BETWEEN 1 AND 5),
    titulo VARCHAR(150),
    comentario TEXT,
    compra_verificada BOOLEAN NOT NULL DEFAULT FALSE,
    aprovado BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id_usuario, id_produto)
);

CREATE TABLE favoritos (
    id_usuario BIGINT NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    id_produto BIGINT NOT NULL REFERENCES produtos(id_produto) ON DELETE CASCADE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_usuario, id_produto)
);

-- Atualiza automaticamente a coluna atualizado_em em tabelas selecionadas.
CREATE OR REPLACE FUNCTION atualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.atualizado_em = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_usuarios_atualizado
BEFORE UPDATE ON usuarios
FOR EACH ROW EXECUTE FUNCTION atualizar_timestamp();

CREATE TRIGGER trg_produtos_atualizado
BEFORE UPDATE ON produtos
FOR EACH ROW EXECUTE FUNCTION atualizar_timestamp();

CREATE TRIGGER trg_carrinhos_atualizado
BEFORE UPDATE ON carrinhos
FOR EACH ROW EXECUTE FUNCTION atualizar_timestamp();

CREATE TRIGGER trg_pedidos_atualizado
BEFORE UPDATE ON pedidos
FOR EACH ROW EXECUTE FUNCTION atualizar_timestamp();

-- Recalcula subtotal e total do pedido quando itens são inseridos,
-- alterados ou removidos.
CREATE OR REPLACE FUNCTION recalcular_total_pedido()
RETURNS TRIGGER AS $$
DECLARE
    v_id_pedido BIGINT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_id_pedido := OLD.id_pedido;
    ELSE
        v_id_pedido := NEW.id_pedido;
    END IF;

    UPDATE pedidos p
    SET subtotal = COALESCE((
            SELECT SUM(ip.subtotal)
            FROM itens_pedido ip
            WHERE ip.id_pedido = v_id_pedido
        ), 0),
        total = GREATEST(
            COALESCE((
                SELECT SUM(ip.subtotal)
                FROM itens_pedido ip
                WHERE ip.id_pedido = v_id_pedido
            ), 0) - p.desconto + p.frete,
            0
        )
    WHERE p.id_pedido = v_id_pedido;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_itens_pedido_recalcular
AFTER INSERT OR UPDATE OR DELETE ON itens_pedido
FOR EACH ROW EXECUTE FUNCTION recalcular_total_pedido();

-- Índices para consultas comuns
CREATE INDEX idx_produtos_nome ON produtos(nome);
CREATE INDEX idx_produtos_categoria ON produtos(id_categoria);
CREATE INDEX idx_produtos_preco ON produtos(preco);
CREATE INDEX idx_pedidos_usuario ON pedidos(id_usuario);
CREATE INDEX idx_pedidos_status ON pedidos(status);
CREATE INDEX idx_pedidos_criado_em ON pedidos(criado_em);
CREATE INDEX idx_itens_pedido_pedido ON itens_pedido(id_pedido);
CREATE INDEX idx_pagamentos_status ON pagamentos(status);
CREATE INDEX idx_avaliacoes_produto ON avaliacoes(id_produto);
CREATE INDEX idx_rastreamento_entrega ON rastreamento_entregas(id_entrega);
