CREATE TABLE lancamentos_compra (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    fornecedor_id BIGINT REFERENCES fornecedores(id),
    situacao VARCHAR(20) NOT NULL DEFAULT 'ABERTA',
    numero_documento VARCHAR(60),
    serie_documento VARCHAR(30),
    modelo_documento VARCHAR(10),
    chave_nfe VARCHAR(44),
    data_emissao DATE,
    data_lancamento DATE NOT NULL DEFAULT CURRENT_DATE,
    data_saida DATE,
    valor_total NUMERIC(14,2) NOT NULL DEFAULT 0,
    cnpj_fornecedor VARCHAR(14),
    nome_fornecedor VARCHAR(255),
    xml_nome_arquivo VARCHAR(255),
    xml_conteudo TEXT,
    agrupamento_id BIGINT,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP,
    CONSTRAINT ck_lancamentos_compra_situacao CHECK (situacao IN ('ABERTA','AUTORIZADA','CANCELADA')),
    CONSTRAINT ck_lancamentos_compra_valor CHECK (valor_total >= 0)
);
CREATE UNIQUE INDEX ux_lancamentos_compra_chave_nfe_empresa
    ON lancamentos_compra(empresa_id, chave_nfe) WHERE chave_nfe IS NOT NULL;
CREATE INDEX idx_lancamentos_compra_empresa_data
    ON lancamentos_compra(empresa_id, data_lancamento DESC, id DESC);
CREATE INDEX idx_lancamentos_compra_fornecedor
    ON lancamentos_compra(empresa_id, fornecedor_id);

CREATE TABLE itens_lancamento_compra (
    id BIGSERIAL PRIMARY KEY,
    lancamento_id BIGINT NOT NULL REFERENCES lancamentos_compra(id) ON DELETE CASCADE,
    produto_id BIGINT REFERENCES produtos(id),
    numero_os VARCHAR(60),
    codigo_produto_fornecedor VARCHAR(100),
    codigo_barras VARCHAR(60),
    descricao VARCHAR(500) NOT NULL,
    ncm VARCHAR(20),
    cfop VARCHAR(10),
    unidade VARCHAR(20),
    quantidade NUMERIC(14,4) NOT NULL DEFAULT 0,
    valor_unitario NUMERIC(14,4) NOT NULL DEFAULT 0,
    desconto NUMERIC(14,2) NOT NULL DEFAULT 0,
    valor_total NUMERIC(14,2) NOT NULL DEFAULT 0,
    fabricante VARCHAR(255),
    CONSTRAINT ck_itens_lancamento_compra_quantidade CHECK (quantidade >= 0),
    CONSTRAINT ck_itens_lancamento_compra_valores CHECK (valor_unitario >= 0 AND desconto >= 0 AND valor_total >= 0)
);
CREATE INDEX idx_itens_lancamento_compra_lancamento ON itens_lancamento_compra(lancamento_id);
CREATE INDEX idx_itens_lancamento_compra_produto ON itens_lancamento_compra(produto_id);
