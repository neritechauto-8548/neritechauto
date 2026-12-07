ALTER TABLE public.diagnosticos
    ADD COLUMN portal_publicado boolean NOT NULL DEFAULT false,
    ADD COLUMN portal_publicado_em timestamp without time zone,
    ADD COLUMN portal_publicado_por bigint,
    ADD CONSTRAINT fk_diagnosticos_portal_publicado_por
        FOREIGN KEY (portal_publicado_por) REFERENCES public.usuarios(id),
    ADD CONSTRAINT ck_diagnosticos_portal_publicacao
        CHECK ((portal_publicado = false AND portal_publicado_em IS NULL AND portal_publicado_por IS NULL)
            OR (portal_publicado = true AND portal_publicado_em IS NOT NULL AND portal_publicado_por IS NOT NULL));

CREATE TABLE public.diagnosticos_portal_auditoria (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id bigint NOT NULL REFERENCES public.empresa(id),
    diagnostico_id bigint NOT NULL REFERENCES public.diagnosticos(id),
    ator_id bigint NOT NULL REFERENCES public.usuarios(id),
    acao character varying(32) NOT NULL,
    criado_em timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_diagnosticos_portal_auditoria_acao
        CHECK (acao IN ('PUBLICADO', 'REVOGADO', 'REVOGADO_POR_EDICAO'))
);

CREATE INDEX ix_diagnosticos_portal_publicados
    ON public.diagnosticos (empresa_id, cliente_id, veiculo_id, data_diagnostico DESC, id DESC)
    WHERE portal_publicado = true;

CREATE INDEX ix_diagnosticos_portal_auditoria
    ON public.diagnosticos_portal_auditoria (empresa_id, diagnostico_id, criado_em DESC);
