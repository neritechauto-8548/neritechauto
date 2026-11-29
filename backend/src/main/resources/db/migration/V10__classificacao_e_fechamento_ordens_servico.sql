ALTER TABLE etiquetas_ordem_servico
    ADD CONSTRAINT uk_etiquetas_ordem_servico_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ordens_servico
    ADD COLUMN etiqueta_id bigint,
    ADD COLUMN data_fechamento timestamp without time zone,
    ADD CONSTRAINT fk_ordens_servico_etiqueta_empresa FOREIGN KEY (etiqueta_id, empresa_id)
        REFERENCES etiquetas_ordem_servico (id, empresa_id);

CREATE INDEX idx_ordens_servico_empresa_etiqueta ON ordens_servico (empresa_id, etiqueta_id)
    WHERE etiqueta_id IS NOT NULL;
CREATE INDEX idx_ordens_servico_empresa_fechamento ON ordens_servico (empresa_id, data_fechamento)
    WHERE data_fechamento IS NOT NULL;
