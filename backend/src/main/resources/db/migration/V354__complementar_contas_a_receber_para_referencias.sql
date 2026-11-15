ALTER TABLE fin_contas_receber
    ALTER COLUMN cliente_id DROP NOT NULL;

ALTER TABLE fin_contas_receber
    ADD COLUMN tipo_favorecido VARCHAR(20) NOT NULL DEFAULT 'CLIENTE',
    ADD COLUMN seguradora_id BIGINT,
    ADD COLUMN numero_documento VARCHAR(80),
    ADD COLUMN valor_acrescimo_desconto NUMERIC(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN valor_tarifa NUMERIC(12,2) NOT NULL DEFAULT 0,
    ADD COLUMN tipo_documento_id BIGINT,
    ADD COLUMN grupo_id BIGINT,
    ADD COLUMN etiqueta_id BIGINT;

CREATE TABLE fin_grupos_contas_receber (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    tipo_grupo VARCHAR(20) NOT NULL,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT ck_fin_grupos_contas_receber_tipo CHECK (tipo_grupo IN ('AGRUPAMENTO', 'PARCELAMENTO'))
);

ALTER TABLE fin_contas_receber
    ADD CONSTRAINT ck_fin_contas_receber_tipo_favorecido CHECK (tipo_favorecido IN ('CLIENTE', 'SEGURADORA')),
    ADD CONSTRAINT fk_fin_contas_receber_seguradora FOREIGN KEY (seguradora_id) REFERENCES seguradoras(id),
    ADD CONSTRAINT fk_fin_contas_receber_grupo FOREIGN KEY (grupo_id) REFERENCES fin_grupos_contas_receber(id),
    ADD CONSTRAINT fk_fin_contas_receber_etiqueta FOREIGN KEY (etiqueta_id) REFERENCES etiquetas_financeiras(id),
    ADD CONSTRAINT fk_fin_contas_receber_tipo_documento FOREIGN KEY (tipo_documento_id) REFERENCES fin_tipos_documento(id),
    ADD CONSTRAINT ck_fin_contas_receber_favorecido CHECK (
        (tipo_favorecido = 'CLIENTE' AND cliente_id IS NOT NULL AND seguradora_id IS NULL)
        OR (tipo_favorecido = 'SEGURADORA' AND seguradora_id IS NOT NULL)
    );

CREATE INDEX idx_fin_contas_receber_grupo ON fin_contas_receber(grupo_id) WHERE grupo_id IS NOT NULL;
CREATE INDEX idx_fin_contas_receber_seguradora ON fin_contas_receber(seguradora_id) WHERE seguradora_id IS NOT NULL;

CREATE TABLE fin_contas_receber_observacoes (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL,
    conta_receber_id BIGINT NOT NULL REFERENCES fin_contas_receber(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_fin_contas_receber_observacoes_titulo ON fin_contas_receber_observacoes(empresa_id, conta_receber_id, data_cadastro);
