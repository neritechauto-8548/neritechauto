ALTER TABLE lancamentos_compra
    ADD COLUMN autorizada_em TIMESTAMP,
    ADD COLUMN atualizar_preco_itens BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE financeiro_lancamento_compra (
    id BIGSERIAL PRIMARY KEY,
    lancamento_id BIGINT NOT NULL UNIQUE REFERENCES lancamentos_compra(id) ON DELETE CASCADE,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    plano_contas_id BIGINT NOT NULL REFERENCES fin_plano_contas(id),
    centro_custo_id BIGINT REFERENCES fin_centros_custo(id),
    vencimento_primeira_parcela DATE NOT NULL,
    quantidade_parcelas INTEGER NOT NULL CHECK (quantidade_parcelas BETWEEN 1 AND 120),
    intervalo_dias INTEGER NOT NULL DEFAULT 30 CHECK (intervalo_dias >= 0),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE parcelas_lancamento_compra (
    id BIGSERIAL PRIMARY KEY,
    financeiro_id BIGINT NOT NULL REFERENCES financeiro_lancamento_compra(id) ON DELETE CASCADE,
    sequencia INTEGER NOT NULL CHECK (sequencia > 0),
    descricao VARCHAR(255) NOT NULL,
    numero_documento VARCHAR(60),
    tipo_documento VARCHAR(60),
    conta_bancaria_id BIGINT REFERENCES contas_bancarias(id),
    vencimento DATE NOT NULL,
    valor NUMERIC(14,2) NOT NULL CHECK (valor >= 0),
    conta_pagar_id BIGINT UNIQUE REFERENCES fin_contas_pagar(id),
    CONSTRAINT uk_parcelas_lancamento_compra_sequencia UNIQUE (financeiro_id, sequencia)
);

CREATE INDEX idx_financeiro_lancamento_compra_empresa
    ON financeiro_lancamento_compra(empresa_id, lancamento_id);
