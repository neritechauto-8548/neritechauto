ALTER TABLE public.agd_lista_espera
    DROP CONSTRAINT agd_lista_espera_status_check;

ALTER TABLE public.agd_lista_espera
    ADD CONSTRAINT agd_lista_espera_status_check
    CHECK (status IN ('AGUARDANDO', 'NOTIFICADO', 'AGENDADO', 'CANCELADO', 'RECUSADO', 'EXPIRADO'));
