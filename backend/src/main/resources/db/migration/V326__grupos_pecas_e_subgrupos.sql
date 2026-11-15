-- Grupos próprios para peças; áreas reaproveitam o cadastro de áreas da oficina.
CREATE TABLE grupos_pecas (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    descricao VARCHAR(200) NOT NULL,
    area_id BIGINT NOT NULL REFERENCES departamentos_contabio(id),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT ck_grupos_pecas_descricao CHECK (length(trim(descricao)) > 0),
    CONSTRAINT uq_grupos_pecas_empresa_id UNIQUE (empresa_id, id)
);
CREATE UNIQUE INDEX uq_grupos_pecas_descricao ON grupos_pecas (empresa_id, lower(trim(descricao)));
CREATE INDEX idx_grupos_pecas_empresa_area_ativo ON grupos_pecas (empresa_id, area_id, ativo);

CREATE TABLE subgrupos_pecas (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    grupo_id BIGINT NOT NULL,
    descricao VARCHAR(200) NOT NULL,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT fk_subgrupos_pecas_grupo FOREIGN KEY (empresa_id, grupo_id)
        REFERENCES grupos_pecas (empresa_id, id) ON DELETE CASCADE,
    CONSTRAINT ck_subgrupos_pecas_descricao CHECK (length(trim(descricao)) > 0)
);
CREATE UNIQUE INDEX uq_subgrupos_pecas_descricao ON subgrupos_pecas (empresa_id, grupo_id, lower(trim(descricao)));
CREATE INDEX idx_subgrupos_pecas_empresa_grupo ON subgrupos_pecas (empresa_id, grupo_id);
