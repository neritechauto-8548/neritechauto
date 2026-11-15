ALTER TABLE fin_contas_receber
    DROP CONSTRAINT ck_fin_contas_receber_favorecido;

ALTER TABLE fin_contas_receber
    ADD CONSTRAINT ck_fin_contas_receber_favorecido CHECK (
        (tipo_favorecido = 'CLIENTE'
            AND seguradora_id IS NULL
            AND (cliente_id IS NOT NULL OR tipo_titulo = 'VENDA_BALCAO'))
        OR (tipo_favorecido = 'SEGURADORA' AND seguradora_id IS NOT NULL)
    );
