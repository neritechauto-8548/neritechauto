-- As integrações e seus registros operacionais pertencem à empresa autenticada.
ALTER TABLE public.integracoes_ativas
    ALTER COLUMN empresa_id SET NOT NULL,
    DROP CONSTRAINT integracoes_ativas_tipo_integracao_check,
    ADD CONSTRAINT uq_integracoes_ativas_empresa_id UNIQUE (empresa_id, id);
ALTER TABLE public.webhooks ALTER COLUMN empresa_id SET NOT NULL;

ALTER TABLE public.tokens_api
    ALTER COLUMN empresa_id SET NOT NULL,
    DROP CONSTRAINT tokens_api_tipo_token_check,
    DROP CONSTRAINT fk_tokens_api_integracao,
    ADD CONSTRAINT fk_tokens_api_integracao_empresa FOREIGN KEY (empresa_id, integracao_id)
        REFERENCES public.integracoes_ativas(empresa_id, id);
ALTER TABLE public.tokens_api RENAME COLUMN token TO token_hash;
ALTER TABLE public.tokens_api
    ALTER COLUMN token_hash TYPE varchar(64),
    DROP CONSTRAINT uq_tokens_api_token,
    ADD CONSTRAINT uq_tokens_api_empresa_token_hash UNIQUE (empresa_id, token_hash),
    ADD CONSTRAINT ck_tokens_api_formato_hash CHECK (token_hash ~ '^[0-9a-f]{64}$');

ALTER TABLE public.logs_integracoes ADD COLUMN empresa_id bigint;
UPDATE public.logs_integracoes AS registro SET empresa_id = integracao.empresa_id
  FROM public.integracoes_ativas AS integracao WHERE registro.integracao_id = integracao.id;
ALTER TABLE public.logs_integracoes
    ALTER COLUMN empresa_id SET NOT NULL,
    DROP CONSTRAINT fk_logs_integracoes_integracao,
    ADD CONSTRAINT fk_logs_integracoes_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id),
    ADD CONSTRAINT fk_logs_integracoes_integracao_empresa FOREIGN KEY (empresa_id, integracao_id)
        REFERENCES public.integracoes_ativas(empresa_id, id);
CREATE INDEX idx_logs_integracoes_empresa ON public.logs_integracoes(empresa_id);

ALTER TABLE public.mapeamentos_dados ADD COLUMN empresa_id bigint;
UPDATE public.mapeamentos_dados AS registro SET empresa_id = integracao.empresa_id
  FROM public.integracoes_ativas AS integracao WHERE registro.integracao_id = integracao.id;
ALTER TABLE public.mapeamentos_dados
    ALTER COLUMN empresa_id SET NOT NULL,
    DROP CONSTRAINT fk_mapeamentos_dados_integracao,
    ADD CONSTRAINT fk_mapeamentos_dados_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id),
    ADD CONSTRAINT fk_mapeamentos_dados_integracao_empresa FOREIGN KEY (empresa_id, integracao_id)
        REFERENCES public.integracoes_ativas(empresa_id, id);
CREATE INDEX idx_mapeamentos_dados_empresa ON public.mapeamentos_dados(empresa_id);

ALTER TABLE public.sincronizacoes ADD COLUMN empresa_id bigint;
UPDATE public.sincronizacoes AS registro SET empresa_id = integracao.empresa_id
  FROM public.integracoes_ativas AS integracao WHERE registro.integracao_id = integracao.id;
ALTER TABLE public.sincronizacoes
    ALTER COLUMN empresa_id SET NOT NULL,
    DROP CONSTRAINT fk_sincronizacoes_integracao,
    ADD CONSTRAINT fk_sincronizacoes_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id),
    ADD CONSTRAINT fk_sincronizacoes_integracao_empresa FOREIGN KEY (empresa_id, integracao_id)
        REFERENCES public.integracoes_ativas(empresa_id, id);
CREATE INDEX idx_sincronizacoes_empresa ON public.sincronizacoes(empresa_id);


ALTER TABLE public.webhooks
    DROP COLUMN headers,
    DROP COLUMN secret_key,
    DROP COLUMN autenticacao_dados,
    ADD CONSTRAINT uq_webhooks_empresa_id UNIQUE (empresa_id, id);
CREATE TABLE public.segredos_webhook (
    empresa_id bigint NOT NULL,
    webhook_id bigint NOT NULL,
    headers_cifrados bytea,
    segredo_cifrado bytea,
    PRIMARY KEY (empresa_id, webhook_id),
    FOREIGN KEY (empresa_id, webhook_id) REFERENCES public.webhooks(empresa_id, id) ON DELETE CASCADE
);
