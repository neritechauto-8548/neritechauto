ALTER TABLE fin_fluxo_caixa
    ADD COLUMN plano_contas_id BIGINT,
    ADD COLUMN tipo_documento_id BIGINT,
    ADD COLUMN tarifa NUMERIC(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN estorno_de_id BIGINT,
    ADD COLUMN estornado BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN transferencia_id BIGINT;

ALTER TABLE fin_fluxo_caixa
    ADD CONSTRAINT fk_fin_fluxo_caixa_plano_contas
        FOREIGN KEY (plano_contas_id) REFERENCES fin_plano_contas(id),
    ADD CONSTRAINT fk_fin_fluxo_caixa_tipo_documento
        FOREIGN KEY (tipo_documento_id) REFERENCES fin_tipos_documento(id),
    ADD CONSTRAINT fk_fin_fluxo_caixa_estorno
        FOREIGN KEY (estorno_de_id) REFERENCES fin_fluxo_caixa(id);

CREATE UNIQUE INDEX uk_fin_fluxo_caixa_estorno_origem
    ON fin_fluxo_caixa(estorno_de_id) WHERE estorno_de_id IS NOT NULL;
CREATE INDEX idx_fin_fluxo_caixa_plano_contas ON fin_fluxo_caixa(plano_contas_id);
CREATE INDEX idx_fin_fluxo_caixa_tipo_documento ON fin_fluxo_caixa(tipo_documento_id);
CREATE INDEX idx_fin_fluxo_caixa_transferencia ON fin_fluxo_caixa(transferencia_id);
