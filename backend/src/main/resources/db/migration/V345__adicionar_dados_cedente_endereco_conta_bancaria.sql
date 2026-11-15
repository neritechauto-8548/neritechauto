ALTER TABLE contas_bancarias
    ADD COLUMN codigo_beneficiario VARCHAR(30),
    ADD COLUMN cedente_id BIGINT REFERENCES empresa(id),
    ADD COLUMN operacao VARCHAR(20),
    ADD COLUMN descricao VARCHAR(255),
    ADD COLUMN cep VARCHAR(9),
    ADD COLUMN logradouro VARCHAR(255),
    ADD COLUMN numero VARCHAR(20),
    ADD COLUMN bairro VARCHAR(100),
    ADD COLUMN estado VARCHAR(2),
    ADD COLUMN cidade VARCHAR(100),
    ADD COLUMN complemento VARCHAR(255);

CREATE INDEX idx_contas_bancarias_cedente ON contas_bancarias (cedente_id);
