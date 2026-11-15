ALTER TABLE fin_tipos_documento RENAME COLUMN criado_em TO data_cadastro;
ALTER TABLE fin_tipos_documento RENAME COLUMN atualizado_em TO data_atualizacao;
ALTER TABLE fin_tipos_documento ADD COLUMN atualizado_por BIGINT;
ALTER TABLE fin_tipos_documento ADD COLUMN versao INTEGER NOT NULL DEFAULT 0;
