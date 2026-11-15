CREATE TABLE contas_bancarias_contatos (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    conta_bancaria_id BIGINT NOT NULL REFERENCES contas_bancarias(id) ON DELETE CASCADE,
    nome VARCHAR(160) NOT NULL,
    email VARCHAR(160),
    telefone VARCHAR(30),
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_contas_bancarias_contatos_conta ON contas_bancarias_contatos (conta_bancaria_id, empresa_id);

CREATE TABLE configuracoes_boleto_contas_bancarias (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    conta_bancaria_id BIGINT NOT NULL UNIQUE REFERENCES contas_bancarias(id) ON DELETE CASCADE,
    numero_convenio VARCHAR(40),
    descricao_convenio VARCHAR(120),
    carteira VARCHAR(30),
    variacao_carteira VARCHAR(30),
    padrao_cnab VARCHAR(30),
    reiniciar_numero_remessa VARCHAR(30),
    numero_atual_remessa VARCHAR(30),
    numero_controlado_banco VARCHAR(30),
    numeracao_atual_boleto VARCHAR(30),
    convenio_consulta_ws BOOLEAN NOT NULL DEFAULT TRUE,
    documento_especies VARCHAR(40),
    titulo_aceite VARCHAR(40),
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_configuracoes_boleto_empresa ON configuracoes_boleto_contas_bancarias (empresa_id);
