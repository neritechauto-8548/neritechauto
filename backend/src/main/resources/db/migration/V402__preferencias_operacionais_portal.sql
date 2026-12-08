CREATE TABLE public.preferencias_portal (
    conta_id bigint NOT NULL,
    finalidade varchar(24) NOT NULL,
    canal varchar(12) NOT NULL,
    habilitada boolean NOT NULL,
    versao integer NOT NULL,
    atualizada_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_preferencias_portal PRIMARY KEY (conta_id, finalidade, canal),
    CONSTRAINT fk_preferencias_portal_conta FOREIGN KEY (conta_id)
        REFERENCES public.contas_portal (id) ON DELETE CASCADE,
    CONSTRAINT ck_preferencias_portal_finalidade CHECK (
        finalidade IN ('AGENDAMENTO', 'ORCAMENTO', 'SERVICO', 'RETIRADA', 'MANUTENCAO')
    ),
    CONSTRAINT ck_preferencias_portal_canal CHECK (canal IN ('PORTAL', 'EMAIL')),
    CONSTRAINT ck_preferencias_portal_versao CHECK (versao >= 1)
);
