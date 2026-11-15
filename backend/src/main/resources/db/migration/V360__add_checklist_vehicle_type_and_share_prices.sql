ALTER TABLE checklist
    ADD COLUMN tipo_veiculo VARCHAR(30) NOT NULL DEFAULT 'CARRO',
    ADD COLUMN exibir_valores_compartilhamento BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE checklist
    ADD CONSTRAINT ck_checklist_tipo_veiculo
    CHECK (tipo_veiculo IN ('CARRO', 'MOTO', 'CAMINHAO', 'UTILITARIO', 'OUTRO'));
