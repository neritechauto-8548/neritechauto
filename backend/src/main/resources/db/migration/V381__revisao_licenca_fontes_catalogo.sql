ALTER TABLE public.catalogo_fontes
    ADD COLUMN versao_licenca integer NOT NULL DEFAULT 0,
    ADD COLUMN avaliada_por_id bigint REFERENCES public.administradores_plataforma(id) ON DELETE SET NULL,
    ADD COLUMN avaliada_em timestamp with time zone,
    ADD COLUMN observacao_licenca text;

ALTER TABLE public.catalogo_fontes
    ADD CONSTRAINT ck_catalogo_fonte_versao_licenca CHECK (versao_licenca >= 0);
