-- Solicitações externas podem ser recusadas sem apagar o histórico do agendamento.
ALTER TABLE agd_agendamentos
    DROP CONSTRAINT IF EXISTS agd_agendamentos_status_check;

ALTER TABLE agd_agendamentos
    ADD CONSTRAINT ck_agd_agendamentos_status
    CHECK (status IN (
        'AGENDADO', 'CONFIRMADO', 'EM_ANDAMENTO', 'CONCLUIDO',
        'CANCELADO', 'NAO_COMPARECEU', 'REAGENDADO', 'RECUSADO'
    ));
