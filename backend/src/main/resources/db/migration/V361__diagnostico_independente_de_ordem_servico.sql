ALTER TABLE diagnosticos
    ALTER COLUMN ordem_servico_id DROP NOT NULL,
    ALTER COLUMN problema_identificado DROP NOT NULL,
    ADD COLUMN empresa_id BIGINT,
    ADD COLUMN cliente_id BIGINT,
    ADD COLUMN veiculo_id BIGINT,
    ADD COLUMN data_entrada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN relato_cliente TEXT;

UPDATE diagnosticos d
SET empresa_id = os.empresa_id,
    cliente_id = os.cliente_id,
    veiculo_id = os.veiculo_id
FROM ordens_servico os
WHERE os.id = d.ordem_servico_id;

ALTER TABLE diagnosticos
    ADD CONSTRAINT fk_diagnostico_empresa FOREIGN KEY (empresa_id) REFERENCES empresa(id),
    ADD CONSTRAINT fk_diagnostico_cliente FOREIGN KEY (cliente_id) REFERENCES cliente(id),
    ADD CONSTRAINT fk_diagnostico_veiculo FOREIGN KEY (veiculo_id) REFERENCES veiculos(id);

CREATE INDEX idx_diagnosticos_empresa_data ON diagnosticos(empresa_id, data_diagnostico DESC);
CREATE INDEX idx_diagnosticos_veiculo ON diagnosticos(veiculo_id);
CREATE INDEX idx_diagnosticos_cliente ON diagnosticos(cliente_id);
