CREATE TABLE fabricantes_pecas (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    descricao VARCHAR(200) NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    bloqueado BOOLEAN NOT NULL DEFAULT FALSE,
    versao INTEGER NOT NULL DEFAULT 0,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    CONSTRAINT ck_fabricantes_pecas_descricao CHECK(length(trim(descricao)) > 0),
    CONSTRAINT uq_fabricantes_pecas_empresa_id UNIQUE(empresa_id,id)
);
CREATE UNIQUE INDEX uq_fabricantes_pecas_descricao ON fabricantes_pecas(empresa_id,lower(trim(descricao)));
CREATE INDEX idx_fabricantes_pecas_empresa_status ON fabricantes_pecas(empresa_id,ativo,bloqueado);
