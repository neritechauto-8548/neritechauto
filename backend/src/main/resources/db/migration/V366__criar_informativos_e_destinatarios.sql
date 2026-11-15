CREATE UNIQUE INDEX ux_usuarios_empresa_id_informativos ON usuarios (empresa_id, id);

CREATE TABLE informativos (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    data_informativo DATE NOT NULL,
    mensagem VARCHAR(1000) NOT NULL,
    criador_id BIGINT NOT NULL,
    responsavel_id BIGINT NOT NULL,
    data_cadastro TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT uq_informativos_empresa_id UNIQUE (empresa_id, id),
    CONSTRAINT fk_informativos_criador_empresa FOREIGN KEY (empresa_id, criador_id) REFERENCES usuarios (empresa_id, id),
    CONSTRAINT fk_informativos_responsavel_empresa FOREIGN KEY (empresa_id, responsavel_id) REFERENCES usuarios (empresa_id, id),
    CONSTRAINT ck_informativos_mensagem_nao_vazia CHECK (length(trim(mensagem)) > 0)
);

CREATE INDEX ix_informativos_empresa_data ON informativos (empresa_id, data_informativo DESC);
CREATE INDEX ix_informativos_empresa_criador ON informativos (empresa_id, criador_id);

CREATE TABLE informativos_destinatarios (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    informativo_id BIGINT NOT NULL,
    usuario_id BIGINT NOT NULL,
    grupo_id BIGINT,
    data_cadastro TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP WITHOUT TIME ZONE,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT fk_informativos_destinatarios_informativo
        FOREIGN KEY (empresa_id, informativo_id) REFERENCES informativos (empresa_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_informativos_destinatarios_usuario
        FOREIGN KEY (empresa_id, usuario_id) REFERENCES usuarios (empresa_id, id),
    CONSTRAINT fk_informativos_destinatarios_grupo
        FOREIGN KEY (empresa_id, grupo_id) REFERENCES grupos_usuarios (empresa_id, id),
    CONSTRAINT uq_informativo_destinatario UNIQUE (informativo_id, usuario_id),
    CONSTRAINT uq_informativos_destinatarios_empresa_id UNIQUE (empresa_id, id)
);

CREATE INDEX ix_informativos_destinatarios_empresa_usuario
    ON informativos_destinatarios (empresa_id, usuario_id);
