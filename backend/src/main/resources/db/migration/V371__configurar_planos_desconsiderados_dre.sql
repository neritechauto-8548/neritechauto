CREATE TABLE fin_dre_planos_desconsiderados (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    plano_contas_id BIGINT NOT NULL REFERENCES fin_plano_contas(id) ON DELETE CASCADE,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    criado_por BIGINT,
    CONSTRAINT uk_fin_dre_plano_desconsiderado UNIQUE (empresa_id, plano_contas_id)
);

CREATE INDEX idx_fin_dre_planos_desconsiderados_empresa
    ON fin_dre_planos_desconsiderados (empresa_id, plano_contas_id);
