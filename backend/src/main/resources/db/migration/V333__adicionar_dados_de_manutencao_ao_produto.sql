ALTER TABLE produtos
    ADD COLUMN quilometragem_manutencao INTEGER,
    ADD COLUMN unidade_alternativa VARCHAR(10),
    ADD COLUMN fator_conversao NUMERIC(15, 4),
    ADD COLUMN disponivel_diagnostico BOOLEAN NOT NULL DEFAULT FALSE;
