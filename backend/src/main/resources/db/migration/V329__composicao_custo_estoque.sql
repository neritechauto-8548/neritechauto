ALTER TABLE estoques
    ADD COLUMN estoque_minimo NUMERIC(10,2),
    ADD COLUMN estoque_maximo NUMERIC(10,2),
    ADD COLUMN ipi_percentual NUMERIC(7,4),
    ADD COLUMN substituicao_tributaria NUMERIC(12,4),
    ADD COLUMN custo_fixo_percentual NUMERIC(7,4),
    ADD COLUMN valor_frete NUMERIC(12,4),
    ADD COLUMN despesas_operacionais_percentual NUMERIC(7,4),
    ADD COLUMN outras_despesas NUMERIC(12,4),
    ADD COLUMN custo_real NUMERIC(12,4),
    ADD COLUMN localizacao VARCHAR(150);
