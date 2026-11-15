ALTER TABLE com_templates_comunicacao
    ADD COLUMN IF NOT EXISTS publico_crm VARCHAR(32);

ALTER TABLE com_templates_comunicacao
    ADD CONSTRAINT ck_com_templates_publico_crm
    CHECK (publico_crm IS NULL OR publico_crm IN (
        'ANIVERSARIANTES',
        'OS_SEM_MOVIMENTO',
        'VENDAS_SEM_MOVIMENTO',
        'PROXIMAS_REVISOES',
        'SERVICOS_FUTUROS',
        'PESQUISA_SATISFACAO'
    ));

CREATE INDEX IF NOT EXISTS idx_com_templates_crm_empresa_publico
    ON com_templates_comunicacao (empresa_id, publico_crm)
    WHERE publico_crm IS NOT NULL;
