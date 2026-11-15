ALTER TABLE ordens_servico
    ADD COLUMN situacao_venda VARCHAR(20);

UPDATE ordens_servico
SET situacao_venda = 'AUTORIZADA'
WHERE tipo_os = 'VENDA_PRODUTO'
  AND situacao_venda IS NULL;

ALTER TABLE ordens_servico
    ADD CONSTRAINT ck_ordens_servico_situacao_venda
    CHECK (situacao_venda IS NULL OR situacao_venda IN ('ABERTA', 'AUTORIZADA', 'CANCELADA'));

CREATE INDEX idx_ordens_servico_venda_status
    ON ordens_servico (empresa_id, tipo_os, situacao_venda, data_abertura DESC);
