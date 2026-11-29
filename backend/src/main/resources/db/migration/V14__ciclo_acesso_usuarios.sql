ALTER TABLE public.usuarios
    ADD COLUMN data_exclusao timestamp,
    ADD COLUMN convite_pendente boolean NOT NULL DEFAULT false;

ALTER TABLE public.tokens_recuperacao_senha
    ADD COLUMN convite boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX uq_usuarios_email_normalizado
    ON public.usuarios (lower(btrim(email)));

CREATE INDEX idx_usuarios_empresa_listagem
    ON public.usuarios (empresa_id, nome_completo, id) WHERE data_exclusao IS NULL;

CREATE INDEX idx_logs_alteracoes_historico_usuarios
    ON public.logs_alteracoes (empresa_id, registro_id, data_alteracao DESC, id DESC)
    WHERE tabela_afetada = 'usuarios' AND contexto_operacao = 'ADM-003';
