CREATE TABLE fin_tipos_documento (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    sigla VARCHAR(20) NOT NULL,
    descricao VARCHAR(160) NOT NULL,
    gera_financeiro BOOLEAN NOT NULL DEFAULT FALSE,
    credenciamento VARCHAR(120),
    condicao_pagamento_fiscal_id BIGINT REFERENCES fin_condicoes_pagamento(id),
    documento_fiscal BOOLEAN NOT NULL DEFAULT FALSE,
    liquidar_a_vista BOOLEAN NOT NULL DEFAULT FALSE,
    aplicar_taxa_fixa BOOLEAN NOT NULL DEFAULT FALSE,
    incluir_conta_bancaria BOOLEAN NOT NULL DEFAULT FALSE,
    incluir_plano_contas BOOLEAN NOT NULL DEFAULT FALSE,
    bloquear_exclusao_compra BOOLEAN NOT NULL DEFAULT FALSE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_por BIGINT,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP,
    CONSTRAINT uk_fin_tipo_documento_empresa_sigla UNIQUE (empresa_id, sigla)
);

CREATE INDEX idx_fin_tipos_documento_empresa_ativo ON fin_tipos_documento(empresa_id, ativo);

CREATE TABLE fin_tipo_documento_parcelas (
    id BIGSERIAL PRIMARY KEY,
    tipo_documento_id BIGINT NOT NULL REFERENCES fin_tipos_documento(id) ON DELETE CASCADE,
    numero_parcelas INTEGER NOT NULL CHECK (numero_parcelas > 0),
    percentual NUMERIC(7,4) NOT NULL CHECK (percentual > 0 AND percentual <= 100),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_fin_tipo_doc_parcela UNIQUE (tipo_documento_id, numero_parcelas)
);

CREATE INDEX idx_fin_tipo_doc_parcelas_tipo ON fin_tipo_documento_parcelas(tipo_documento_id);
