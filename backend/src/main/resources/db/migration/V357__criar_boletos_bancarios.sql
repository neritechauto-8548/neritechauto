CREATE TABLE fin_boletos_bancarios (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    conta_receber_id BIGINT NOT NULL UNIQUE REFERENCES fin_contas_receber(id),
    conta_bancaria_id BIGINT NOT NULL REFERENCES contas_bancarias(id),
    codigo_parcela VARCHAR(60),
    nosso_numero VARCHAR(40) NOT NULL,
    numero_documento VARCHAR(80),
    data_emissao DATE NOT NULL,
    data_vencimento DATE NOT NULL,
    valor NUMERIC(12,2) NOT NULL,
    situacao VARCHAR(30) NOT NULL DEFAULT 'EMITIDO',
    remessa_gerada BOOLEAN NOT NULL DEFAULT FALSE,
    data_remessa TIMESTAMP,
    data_retorno TIMESTAMP,
    data_solicitacao_baixa TIMESTAMP,
    ultima_ocorrencia VARCHAR(500),
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT uk_fin_boletos_empresa_nosso_numero UNIQUE (empresa_id, nosso_numero),
    CONSTRAINT ck_fin_boletos_valor CHECK (valor >= 0)
);

CREATE INDEX idx_fin_boletos_empresa_status ON fin_boletos_bancarios (empresa_id, situacao, data_vencimento);
CREATE INDEX idx_fin_boletos_conta_bancaria ON fin_boletos_bancarios (conta_bancaria_id, empresa_id);

CREATE TABLE fin_boletos_arquivos (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    tipo VARCHAR(20) NOT NULL,
    nome_arquivo VARCHAR(255) NOT NULL,
    quantidade_registros INTEGER NOT NULL DEFAULT 0,
    resumo VARCHAR(1000),
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    criado_por BIGINT,
    CONSTRAINT ck_fin_boletos_arquivos_tipo CHECK (tipo IN ('REMESSA', 'RETORNO'))
);

CREATE INDEX idx_fin_boletos_arquivos_empresa_data ON fin_boletos_arquivos (empresa_id, data_cadastro DESC);
