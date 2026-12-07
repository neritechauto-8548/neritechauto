ALTER TABLE public.vinculos_portal
    DROP CONSTRAINT ck_vinculos_portal_aceite;

ALTER TABLE public.vinculos_portal
    ADD CONSTRAINT ck_vinculos_portal_aceite CHECK (
        (estado = 'PENDENTE_ACEITE' AND aceito_em IS NULL AND conta_id IS NULL)
        OR (estado = 'REVOGADO' AND aceito_em IS NULL AND conta_id IS NULL)
        OR (estado IN ('ATIVO', 'SUSPENSO', 'REVOGADO') AND aceito_em IS NOT NULL AND conta_id IS NOT NULL)
    );
