CREATE UNIQUE INDEX uq_acessorios_empresa_descricao_normalizada
    ON public.acessorios_veiculo (empresa_id, lower(btrim(descricao)));

CREATE UNIQUE INDEX uq_subareas_empresa_area_descricao_normalizada
    ON public.subareas_oficina (empresa_id, area_id, lower(btrim(descricao)));

CREATE UNIQUE INDEX uq_servicos_empresa_nome_normalizado
    ON public.servicos (empresa_id, lower(btrim(nome)));

CREATE UNIQUE INDEX uq_departamentos_contabio_empresa_id
    ON public.departamentos_contabio (empresa_id, id);

CREATE UNIQUE INDEX uq_servicos_empresa_id
    ON public.servicos (empresa_id, id);

ALTER TABLE public.servicos ADD CONSTRAINT fk_servicos_area_empresa
    FOREIGN KEY (empresa_id, area_id) REFERENCES public.departamentos_contabio (empresa_id, id);

ALTER TABLE public.subareas_oficina ADD CONSTRAINT fk_subareas_area_empresa
    FOREIGN KEY (empresa_id, area_id) REFERENCES public.departamentos_contabio (empresa_id, id);

ALTER TABLE public.aplicacoes_servico_modelo ADD CONSTRAINT fk_aplicacoes_servico_empresa
    FOREIGN KEY (empresa_id, servico_id) REFERENCES public.servicos (empresa_id, id);

ALTER TABLE public.precos_servico_empresa ADD CONSTRAINT fk_precos_servico_empresa
    FOREIGN KEY (empresa_id, servico_id) REFERENCES public.servicos (empresa_id, id);

CREATE UNIQUE INDEX uq_subareas_empresa_area_id
    ON public.subareas_oficina (empresa_id, area_id, id);

ALTER TABLE public.servicos ADD COLUMN subarea_id bigint;

ALTER TABLE public.servicos ADD CONSTRAINT ck_servico_subarea_exige_area
    CHECK (subarea_id IS NULL OR area_id IS NOT NULL);

ALTER TABLE public.servicos ADD CONSTRAINT fk_servicos_subarea_empresa_area
    FOREIGN KEY (empresa_id, area_id, subarea_id) REFERENCES public.subareas_oficina (empresa_id, area_id, id);

ALTER TABLE public.aplicacoes_servico_modelo ADD COLUMN versao integer NOT NULL DEFAULT 0;
