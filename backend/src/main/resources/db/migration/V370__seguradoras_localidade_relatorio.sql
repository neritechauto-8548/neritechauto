-- Localização estruturada das seguradoras para consulta e relatórios.
-- Os campos são opcionais: registros antigos não tinham estado/cidade persistidos.
ALTER TABLE seguradoras
    ADD COLUMN estado CHAR(2),
    ADD COLUMN cidade VARCHAR(100);

ALTER TABLE seguradoras
    ADD CONSTRAINT ck_seguradoras_estado_uf
        CHECK (estado IS NULL OR estado ~ '^[A-Z]{2}$');

CREATE INDEX idx_seguradoras_empresa_estado_cidade
    ON seguradoras (empresa_id, estado, cidade);
