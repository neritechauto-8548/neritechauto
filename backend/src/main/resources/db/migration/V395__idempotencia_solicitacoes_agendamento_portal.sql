ALTER TABLE public.vinculos_portal
    ADD CONSTRAINT uq_vinculos_portal_id_empresa_cliente UNIQUE (id, empresa_id, cliente_id);

ALTER TABLE public.agd_lista_espera
    ADD CONSTRAINT uq_agd_lista_espera_id_empresa_cliente UNIQUE (id, empresa_id, cliente_id);

CREATE TABLE public.agd_solicitacoes_portal_idempotencia (
    empresa_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    conta_portal_id bigint NOT NULL,
    vinculo_id bigint NOT NULL,
    chave_idempotencia uuid NOT NULL,
    payload_sha256 char(64) NOT NULL,
    lista_espera_id bigint NOT NULL,
    criada_em timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_agd_solicitacoes_portal_idempotencia
        PRIMARY KEY (empresa_id, cliente_id, conta_portal_id, vinculo_id, chave_idempotencia),
    CONSTRAINT uq_agd_solicitacoes_portal_idempotencia_lista UNIQUE (lista_espera_id),
    CONSTRAINT fk_agd_solicitacoes_portal_idempotencia_cliente
        FOREIGN KEY (cliente_id, empresa_id) REFERENCES public.cliente (id, empresa_id) ON DELETE RESTRICT,
    CONSTRAINT fk_agd_solicitacoes_portal_idempotencia_conta
        FOREIGN KEY (conta_portal_id) REFERENCES public.contas_portal (id) ON DELETE RESTRICT,
    CONSTRAINT fk_agd_solicitacoes_portal_idempotencia_vinculo
        FOREIGN KEY (vinculo_id, empresa_id, cliente_id)
        REFERENCES public.vinculos_portal (id, empresa_id, cliente_id) ON DELETE RESTRICT,
    CONSTRAINT fk_agd_solicitacoes_portal_idempotencia_lista
        FOREIGN KEY (lista_espera_id, empresa_id, cliente_id)
        REFERENCES public.agd_lista_espera (id, empresa_id, cliente_id) ON DELETE CASCADE,
    CONSTRAINT ck_agd_solicitacoes_portal_idempotencia_hash
        CHECK (payload_sha256 ~ '^[0-9a-f]{64}$')
);
