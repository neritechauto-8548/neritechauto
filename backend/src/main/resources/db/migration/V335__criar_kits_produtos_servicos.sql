CREATE TABLE kits_produtos_servicos (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    descricao VARCHAR(255) NOT NULL,
    acrescimo_percentual NUMERIC(7,2) NOT NULL DEFAULT 0,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_kits_produtos_servicos_empresa_descricao
    ON kits_produtos_servicos (empresa_id, lower(descricao));

CREATE TABLE itens_kits_produtos_servicos (
    id BIGSERIAL PRIMARY KEY,
    kit_id BIGINT NOT NULL REFERENCES kits_produtos_servicos(id) ON DELETE CASCADE,
    tipo_item VARCHAR(10) NOT NULL CHECK (tipo_item IN ('PECA', 'SERVICO')),
    produto_id BIGINT REFERENCES produtos(id),
    servico_id BIGINT REFERENCES servicos(id),
    quantidade NUMERIC(12,3) NOT NULL DEFAULT 1 CHECK (quantidade > 0),
    acrescimo_percentual NUMERIC(7,2) NOT NULL DEFAULT 0,
    CHECK ((tipo_item = 'PECA' AND produto_id IS NOT NULL AND servico_id IS NULL)
        OR (tipo_item = 'SERVICO' AND servico_id IS NOT NULL AND produto_id IS NULL))
);

CREATE INDEX idx_itens_kits_kit ON itens_kits_produtos_servicos (kit_id);
