ALTER TABLE produtos
    ADD COLUMN codigo_empresa VARCHAR(50),
    ADD COLUMN codigo_localiza VARCHAR(50);

CREATE INDEX idx_produtos_empresa_codigo_empresa ON produtos (empresa_id, codigo_empresa);
