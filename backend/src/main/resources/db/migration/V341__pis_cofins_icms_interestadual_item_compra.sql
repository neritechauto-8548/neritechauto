ALTER TABLE itens_lancamento_compra
    ADD COLUMN cst_pis VARCHAR(10),
    ADD COLUMN tipo_calculo_pis VARCHAR(30),
    ADD COLUMN aliquota_pis NUMERIC(9,4),
    ADD COLUMN base_calculo_pis NUMERIC(14,2),
    ADD COLUMN valor_unidade_pis NUMERIC(14,4),
    ADD COLUMN valor_total_pis NUMERIC(14,2),
    ADD COLUMN tipo_calculo_pis_st VARCHAR(30),
    ADD COLUMN aliquota_pis_st NUMERIC(9,4),
    ADD COLUMN base_calculo_pis_st NUMERIC(14,2),
    ADD COLUMN valor_unidade_pis_st NUMERIC(14,4),
    ADD COLUMN valor_total_pis_st NUMERIC(14,2),
    ADD COLUMN cst_cofins VARCHAR(10),
    ADD COLUMN tipo_calculo_cofins VARCHAR(30),
    ADD COLUMN aliquota_cofins NUMERIC(9,4),
    ADD COLUMN base_calculo_cofins NUMERIC(14,2),
    ADD COLUMN valor_unidade_cofins NUMERIC(14,4),
    ADD COLUMN valor_total_cofins NUMERIC(14,2),
    ADD COLUMN tipo_calculo_cofins_st VARCHAR(30),
    ADD COLUMN aliquota_cofins_st NUMERIC(9,4),
    ADD COLUMN base_calculo_cofins_st NUMERIC(14,2),
    ADD COLUMN valor_unidade_cofins_st NUMERIC(14,4),
    ADD COLUMN valor_total_cofins_st NUMERIC(14,2),
    ADD COLUMN aliquota_icms_fcp_interestadual NUMERIC(9,4),
    ADD COLUMN base_icms_interestadual NUMERIC(14,2),
    ADD COLUMN aliquota_icms_uf_destino NUMERIC(9,4),
    ADD COLUMN aliquota_icms_interestadual NUMERIC(9,4),
    ADD COLUMN percentual_partilha_icms NUMERIC(9,4),
    ADD COLUMN valor_icms_destinatario NUMERIC(14,2),
    ADD COLUMN valor_icms_remetente NUMERIC(14,2),
    ADD COLUMN valor_icms_fcp_interestadual NUMERIC(14,2);

ALTER TABLE itens_lancamento_compra
    ADD CONSTRAINT ck_item_compra_pis_cofins_interestadual_nao_negativos CHECK (
        COALESCE(aliquota_pis,0) >= 0 AND COALESCE(base_calculo_pis,0) >= 0
        AND COALESCE(valor_unidade_pis,0) >= 0 AND COALESCE(valor_total_pis,0) >= 0
        AND COALESCE(aliquota_pis_st,0) >= 0 AND COALESCE(base_calculo_pis_st,0) >= 0
        AND COALESCE(valor_unidade_pis_st,0) >= 0 AND COALESCE(valor_total_pis_st,0) >= 0
        AND COALESCE(aliquota_cofins,0) >= 0 AND COALESCE(base_calculo_cofins,0) >= 0
        AND COALESCE(valor_unidade_cofins,0) >= 0 AND COALESCE(valor_total_cofins,0) >= 0
        AND COALESCE(aliquota_cofins_st,0) >= 0 AND COALESCE(base_calculo_cofins_st,0) >= 0
        AND COALESCE(valor_unidade_cofins_st,0) >= 0 AND COALESCE(valor_total_cofins_st,0) >= 0
        AND COALESCE(aliquota_icms_fcp_interestadual,0) >= 0 AND COALESCE(base_icms_interestadual,0) >= 0
        AND COALESCE(aliquota_icms_uf_destino,0) >= 0 AND COALESCE(aliquota_icms_interestadual,0) >= 0
        AND COALESCE(percentual_partilha_icms,0) >= 0 AND COALESCE(valor_icms_destinatario,0) >= 0
        AND COALESCE(valor_icms_remetente,0) >= 0 AND COALESCE(valor_icms_fcp_interestadual,0) >= 0
    );
