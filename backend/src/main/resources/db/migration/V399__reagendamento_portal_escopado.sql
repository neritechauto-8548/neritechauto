ALTER TABLE public.agd_agendamentos
    ADD CONSTRAINT uq_agd_agendamentos_id_empresa_cliente
        UNIQUE (id, empresa_id, cliente_id);

ALTER TABLE public.agd_reagendamentos
    ADD COLUMN empresa_id bigint,
    ADD COLUMN cliente_id bigint,
    ADD COLUMN veiculo_id bigint,
    ADD COLUMN conta_portal_id bigint,
    ADD COLUMN vinculo_portal_id bigint,
    ADD COLUMN estado_portal varchar(24) NOT NULL DEFAULT 'LEGADO',
    ADD COLUMN data_preferida date,
    ADD COLUMN hora_preferida time without time zone,
    ADD COLUMN hora_fim_novo time without time zone,
    ADD COLUMN contraproposta_expira_em timestamp with time zone,
    ADD COLUMN solicitada_em timestamp with time zone;

UPDATE public.agd_reagendamentos r
SET empresa_id = a.empresa_id,
    cliente_id = a.cliente_id,
    veiculo_id = a.veiculo_id
FROM public.agd_agendamentos a
WHERE a.id = r.agendamento_original_id;

ALTER TABLE public.agd_reagendamentos
    ALTER COLUMN empresa_id SET NOT NULL,
    ALTER COLUMN cliente_id SET NOT NULL,
    ALTER COLUMN data_novo DROP NOT NULL,
    ALTER COLUMN hora_novo DROP NOT NULL,
    ADD CONSTRAINT ck_agd_reagendamentos_estado_portal
        CHECK (estado_portal IN ('LEGADO', 'SOLICITADO', 'CONTRAPROPOSTO', 'AGENDADO', 'RECUSADO')),
    ADD CONSTRAINT ck_agd_reagendamentos_portal_escopo
        CHECK (estado_portal = 'LEGADO' OR
               (empresa_id IS NOT NULL AND cliente_id IS NOT NULL AND veiculo_id IS NOT NULL
                AND conta_portal_id IS NOT NULL AND vinculo_portal_id IS NOT NULL
                AND data_preferida IS NOT NULL AND hora_preferida IS NOT NULL AND solicitada_em IS NOT NULL)),
    ADD CONSTRAINT ck_agd_reagendamentos_portal_proposta
        CHECK (estado_portal <> 'CONTRAPROPOSTO' OR
               (data_novo IS NOT NULL AND hora_novo IS NOT NULL AND hora_fim_novo IS NOT NULL
                AND contraproposta_expira_em IS NOT NULL)),
    ADD CONSTRAINT ck_agd_reagendamentos_portal_agendado
        CHECK (estado_portal <> 'AGENDADO' OR
               (agendamento_novo_id IS NOT NULL AND aprovado_cliente IS TRUE
                AND data_novo IS NOT NULL AND hora_novo IS NOT NULL AND hora_fim_novo IS NOT NULL));

ALTER TABLE public.agd_reagendamentos
    ADD CONSTRAINT fk_agd_reagendamentos_cliente_empresa
        FOREIGN KEY (cliente_id, empresa_id) REFERENCES public.cliente (id, empresa_id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_agd_reagendamentos_veiculo_empresa
        FOREIGN KEY (veiculo_id, empresa_id) REFERENCES public.veiculos (id, empresa_id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_agd_reagendamentos_vinculo_portal
        FOREIGN KEY (vinculo_portal_id, empresa_id, cliente_id)
        REFERENCES public.vinculos_portal (id, empresa_id, cliente_id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_agd_reagendamentos_conta_portal
        FOREIGN KEY (conta_portal_id) REFERENCES public.contas_portal (id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_agd_reagendamentos_agendamento_original_escopo
        FOREIGN KEY (agendamento_original_id, empresa_id, cliente_id)
        REFERENCES public.agd_agendamentos (id, empresa_id, cliente_id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_agd_reagendamentos_agendamento_novo_escopo
        FOREIGN KEY (agendamento_novo_id, empresa_id, cliente_id)
        REFERENCES public.agd_agendamentos (id, empresa_id, cliente_id) ON DELETE RESTRICT NOT VALID;

CREATE UNIQUE INDEX uq_agd_reagendamentos_portal_aberto
    ON public.agd_reagendamentos (agendamento_original_id)
    WHERE estado_portal IN ('SOLICITADO', 'CONTRAPROPOSTO');

CREATE INDEX idx_agd_reagendamentos_portal_empresa_estado
    ON public.agd_reagendamentos (empresa_id, estado_portal, solicitada_em DESC)
    WHERE empresa_id IS NOT NULL;
