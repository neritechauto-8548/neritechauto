ALTER TABLE itens_lancamento_compra
    ADD COLUMN regime_tributario VARCHAR(40),
    ADD COLUMN cst_icms VARCHAR(10),
    ADD COLUMN origem_icms VARCHAR(10),
    ADD COLUMN modalidade_bc_icms VARCHAR(10),
    ADD COLUMN reducao_bc_icms NUMERIC(14,4),
    ADD COLUMN base_calculo_icms NUMERIC(14,2),
    ADD COLUMN aliquota_icms NUMERIC(9,4),
    ADD COLUMN valor_icms NUMERIC(14,2),
    ADD COLUMN base_calculo_fcp NUMERIC(14,2),
    ADD COLUMN aliquota_fcp NUMERIC(9,4),
    ADD COLUMN valor_fcp NUMERIC(14,2),
    ADD COLUMN valor_icms_desonerado NUMERIC(14,2),
    ADD COLUMN motivo_desoneracao_icms VARCHAR(10),
    ADD COLUMN modalidade_bc_icms_st VARCHAR(10),
    ADD COLUMN mva_icms_st NUMERIC(9,4),
    ADD COLUMN reducao_bc_icms_st NUMERIC(9,4),
    ADD COLUMN base_calculo_fcp_st NUMERIC(14,2),
    ADD COLUMN aliquota_fcp_st NUMERIC(9,4),
    ADD COLUMN valor_fcp_st NUMERIC(14,2),
    ADD COLUMN base_icms_st_retido NUMERIC(14,2),
    ADD COLUMN valor_icms_st_retido NUMERIC(14,2),
    ADD COLUMN cst_ipi VARCHAR(10),
    ADD COLUMN aliquota_ipi NUMERIC(9,4),
    ADD COLUMN base_calculo_ipi NUMERIC(14,2),
    ADD COLUMN valor_ipi NUMERIC(14,2);

ALTER TABLE itens_lancamento_compra
    ADD CONSTRAINT ck_item_compra_tributos_nao_negativos CHECK (
        COALESCE(reducao_bc_icms,0) >= 0 AND COALESCE(base_calculo_icms,0) >= 0
        AND COALESCE(aliquota_icms,0) >= 0 AND COALESCE(valor_icms,0) >= 0
        AND COALESCE(base_calculo_fcp,0) >= 0 AND COALESCE(aliquota_fcp,0) >= 0
        AND COALESCE(valor_fcp,0) >= 0 AND COALESCE(valor_icms_desonerado,0) >= 0
        AND COALESCE(mva_icms_st,0) >= 0 AND COALESCE(reducao_bc_icms_st,0) >= 0
        AND COALESCE(base_calculo_fcp_st,0) >= 0 AND COALESCE(aliquota_fcp_st,0) >= 0
        AND COALESCE(valor_fcp_st,0) >= 0 AND COALESCE(base_icms_st_retido,0) >= 0
        AND COALESCE(valor_icms_st_retido,0) >= 0 AND COALESCE(aliquota_ipi,0) >= 0
        AND COALESCE(base_calculo_ipi,0) >= 0 AND COALESCE(valor_ipi,0) >= 0
    );
