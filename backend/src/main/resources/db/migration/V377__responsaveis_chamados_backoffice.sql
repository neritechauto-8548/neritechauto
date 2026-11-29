ALTER TABLE public.interacoes_chamados_backoffice
    DROP CONSTRAINT ck_interacao_chamado_tipo;

ALTER TABLE public.interacoes_chamados_backoffice
    ADD CONSTRAINT ck_interacao_chamado_tipo
    CHECK (tipo IN ('ABERTURA', 'NOTA_INTERNA', 'MUDANCA_STATUS', 'MUDANCA_RESPONSAVEL'));
