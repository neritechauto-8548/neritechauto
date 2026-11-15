ALTER TABLE fin_contas_pagar
    ADD COLUMN funcionario_id BIGINT,
    ADD COLUMN tipo_favorecido VARCHAR(20) NOT NULL DEFAULT 'FORNECEDOR',
    ADD COLUMN tipo_documento_id BIGINT,
    ADD COLUMN valor_acrescimo_desconto NUMERIC(10,2) NOT NULL DEFAULT 0;

CREATE TABLE fin_grupos_contas_pagar (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE fin_contas_pagar ADD COLUMN grupo_id BIGINT;
ALTER TABLE fin_contas_pagar ADD COLUMN etiqueta_id BIGINT;

ALTER TABLE fin_contas_pagar
    ADD CONSTRAINT ck_fin_contas_pagar_tipo_favorecido
        CHECK (tipo_favorecido IN ('FORNECEDOR', 'FUNCIONARIO')),
    ADD CONSTRAINT fk_fin_contas_pagar_funcionario
        FOREIGN KEY (funcionario_id) REFERENCES funcionarios(id),
    ADD CONSTRAINT fk_fin_contas_pagar_tipo_documento
        FOREIGN KEY (tipo_documento_id) REFERENCES fin_tipos_documento(id),
    ADD CONSTRAINT fk_fin_contas_pagar_grupo
        FOREIGN KEY (grupo_id) REFERENCES fin_grupos_contas_pagar(id),
    ADD CONSTRAINT fk_fin_contas_pagar_etiqueta
        FOREIGN KEY (etiqueta_id) REFERENCES etiquetas_financeiras(id);

CREATE INDEX idx_fin_contas_pagar_funcionario
    ON fin_contas_pagar(funcionario_id) WHERE funcionario_id IS NOT NULL;
CREATE INDEX idx_fin_contas_pagar_grupo
    ON fin_contas_pagar(grupo_id) WHERE grupo_id IS NOT NULL;
