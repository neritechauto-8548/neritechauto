ALTER TABLE lancamentos_compra
    ADD COLUMN dados_adicionais TEXT,
    ADD COLUMN destino_operacao VARCHAR(120) NOT NULL DEFAULT '1 - Operação interna',
    ADD COLUMN tipo_documento VARCHAR(120),
    ADD COLUMN tipo_frete VARCHAR(80) NOT NULL DEFAULT 'Destinatário',
    ADD COLUMN nota_fiscal_frete BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN frete_despesas_base_icms_st BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN frete_despesas_base_ipi BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN deduzir_icms_desonerado BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN despesas_individualizadas BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN valor_frete NUMERIC(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN valor_despesas NUMERIC(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN valor_desconto NUMERIC(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN tipo_ente_governamental VARCHAR(120),
    ADD COLUMN tipo_operacao_governamental VARCHAR(120),
    ADD CONSTRAINT ck_lancamentos_compra_valores_adicionais
        CHECK (valor_frete >= 0 AND valor_despesas >= 0 AND valor_desconto >= 0);
