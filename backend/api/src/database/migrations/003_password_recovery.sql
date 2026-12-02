ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS senha_alterada_em TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS recuperacoes_senha (
    id_recuperacao BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expira_em TIMESTAMPTZ NOT NULL,
    utilizado_em TIMESTAMPTZ,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recuperacoes_usuario_validade
    ON recuperacoes_senha (id_usuario, expira_em DESC)
    WHERE utilizado_em IS NULL;