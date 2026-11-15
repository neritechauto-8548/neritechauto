CREATE TABLE fin_previsoes_pagamento (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    tipo_favorecido VARCHAR(20) NOT NULL,
    fornecedor_id BIGINT,
    funcionario_id BIGINT,
    descricao VARCHAR(255) NOT NULL,
    numero_documento VARCHAR(80),
    plano_contas_id BIGINT NOT NULL REFERENCES fin_plano_contas(id),
    tipo_documento_id BIGINT NOT NULL REFERENCES fin_tipos_documento(id),
    centro_custo_id BIGINT REFERENCES departamentos_contabio(id),
    conta_bancaria_id BIGINT REFERENCES contas_bancarias(id),
    dia_pagamento SMALLINT NOT NULL CHECK (dia_pagamento BETWEEN 1 AND 31),
    valor NUMERIC(12,2) NOT NULL CHECK (valor > 0),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT ck_fin_previsao_favorecido CHECK (
        (tipo_favorecido='FORNECEDOR' AND fornecedor_id IS NOT NULL AND funcionario_id IS NULL)
        OR (tipo_favorecido='FUNCIONARIO' AND funcionario_id IS NOT NULL AND fornecedor_id IS NULL)
    ),
    CONSTRAINT fk_fin_previsao_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id),
    CONSTRAINT fk_fin_previsao_funcionario FOREIGN KEY (funcionario_id) REFERENCES funcionarios(id)
);
CREATE INDEX idx_fin_previsoes_empresa_ativo ON fin_previsoes_pagamento(empresa_id, ativo);

CREATE TABLE fin_lancamentos_migrados (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('PAGAR','RECEBER')),
    codigo_origem VARCHAR(100) NOT NULL,
    empresa_origem VARCHAR(255),
    descricao VARCHAR(500) NOT NULL,
    numero_documento VARCHAR(100),
    favorecido VARCHAR(255),
    tipo_documento VARCHAR(100),
    data_emissao DATE,
    data_vencimento DATE,
    data_pagamento DATE,
    situacao VARCHAR(50),
    valor NUMERIC(14,2),
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    criado_por BIGINT,
    CONSTRAINT uk_fin_lanc_migrados_origem UNIQUE (empresa_id, tipo, codigo_origem)
);
CREATE INDEX idx_fin_lanc_migrados_empresa_tipo ON fin_lancamentos_migrados(empresa_id, tipo, id DESC);
