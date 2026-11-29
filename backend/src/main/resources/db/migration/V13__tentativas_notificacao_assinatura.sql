ALTER TABLE public.notificacoes_assinatura
    ADD COLUMN tentativas_email integer NOT NULL DEFAULT 0 CHECK (tentativas_email >= 0),
    ADD COLUMN proxima_tentativa_em timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX ix_notificacoes_assinatura_email_pendente
    ON public.notificacoes_assinatura (proxima_tentativa_em, id)
    WHERE canal = 'EMAIL' AND estado = 'PENDENTE';
