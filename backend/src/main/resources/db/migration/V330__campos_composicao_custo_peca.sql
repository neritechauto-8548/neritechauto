ALTER TABLE estoques
    ADD COLUMN icms_desonerado NUMERIC(12,4),
    ADD COLUMN margem_lucro_percentual NUMERIC(7,4),
    ADD COLUMN desconto_maximo_percentual NUMERIC(7,4),
    ADD COLUMN preco_venda NUMERIC(12,4),
    ADD COLUMN comissao_percentual NUMERIC(7,4);
