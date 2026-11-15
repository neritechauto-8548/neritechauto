ALTER TABLE produtos ADD COLUMN tipo_produto VARCHAR(20) NOT NULL DEFAULT 'PECA';
ALTER TABLE produtos ADD CONSTRAINT ck_produtos_tipo_produto CHECK (tipo_produto IN ('PECA', 'INSUMO'));
CREATE INDEX idx_produtos_empresa_tipo_nome ON produtos (empresa_id, tipo_produto, nome);
