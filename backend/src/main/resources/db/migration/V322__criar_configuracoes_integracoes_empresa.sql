-- Configurações de conectores externos; a tabela configuracoes_integracoes_empresa
-- existente pertence às configurações antigas da empresa e é mantida intacta.
CREATE TABLE configuracoes_conectores_empresa (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
    integracao VARCHAR(40) NOT NULL CHECK (integracao IN ('AUDATEX_WEB', 'IMPORTACAO_CILIA')),
    configurada_por BIGINT REFERENCES usuarios(id),
    area_funilaria_id BIGINT REFERENCES departamentos_contabio(id),
    area_vidracaria_id BIGINT REFERENCES departamentos_contabio(id),
    area_tapecaria_id BIGINT REFERENCES departamentos_contabio(id),
    area_eletrica_id BIGINT REFERENCES departamentos_contabio(id),
    area_mecanica_id BIGINT REFERENCES departamentos_contabio(id),
    versao INTEGER NOT NULL DEFAULT 0,
    atualizada_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_config_conector_empresa UNIQUE (empresa_id, integracao)
);

CREATE TABLE segredos_conectores_empresa (
    empresa_id BIGINT NOT NULL,
    integracao VARCHAR(40) NOT NULL,
    segredo_cifrado BYTEA NOT NULL,
    atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (empresa_id, integracao),
    CONSTRAINT fk_segredo_conector_empresa FOREIGN KEY (empresa_id, integracao)
        REFERENCES configuracoes_conectores_empresa(empresa_id, integracao) ON DELETE CASCADE
);
