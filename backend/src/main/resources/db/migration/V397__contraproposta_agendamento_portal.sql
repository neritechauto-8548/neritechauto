ALTER TABLE public.agd_lista_espera
    ADD COLUMN data_contraproposta date,
    ADD COLUMN hora_inicio_contraproposta time without time zone,
    ADD COLUMN hora_fim_contraproposta time without time zone;

ALTER TABLE public.agd_lista_espera
    DROP CONSTRAINT agd_lista_espera_status_check;

ALTER TABLE public.agd_lista_espera
    ADD CONSTRAINT agd_lista_espera_status_check
    CHECK (status IN ('AGUARDANDO', 'NOTIFICADO', 'AGENDADO', 'CONTRAPROPOSTO', 'CANCELADO', 'RECUSADO', 'EXPIRADO')),
    ADD CONSTRAINT agd_lista_espera_contraproposta_check
    CHECK (
        (data_contraproposta IS NULL AND hora_inicio_contraproposta IS NULL AND hora_fim_contraproposta IS NULL)
        OR
        (data_contraproposta IS NOT NULL AND hora_inicio_contraproposta IS NOT NULL
            AND hora_fim_contraproposta IS NOT NULL AND hora_fim_contraproposta > hora_inicio_contraproposta)
    );
