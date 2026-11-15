-- Atividades e diários do pátio são entidades próprias; uma atividade pode
-- existir antes ou sem uma ordem de serviço vinculada.
ALTER TABLE cliente ADD CONSTRAINT uq_cliente_id_empresa UNIQUE (id, empresa_id);
-- A constraint unique equivalente em veiculos já existe como índice uq_veiculos_id_empresa.
ALTER TABLE funcionarios ADD CONSTRAINT uq_funcionarios_id_empresa UNIQUE (id, empresa_id);
ALTER TABLE status_os ADD CONSTRAINT uq_status_os_id_empresa UNIQUE (id, empresa_id);
ALTER TABLE servicos ADD CONSTRAINT uq_servicos_id_empresa UNIQUE (id, empresa_id);
ALTER TABLE usuarios ADD CONSTRAINT uq_usuarios_id_empresa UNIQUE (id, empresa_id);

CREATE TABLE patio_situacoes (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    nome VARCHAR(80) NOT NULL,
    cor VARCHAR(7) NOT NULL DEFAULT '#4F46E5',
    ordem_exibicao INTEGER NOT NULL DEFAULT 0,
    padrao BOOLEAN NOT NULL DEFAULT FALSE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    versao INTEGER NOT NULL DEFAULT 0,
    criado_por BIGINT,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_por BIGINT,
    data_atualizacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_patio_situacoes_nome UNIQUE (empresa_id, nome),
    CONSTRAINT uq_patio_situacoes_id_empresa UNIQUE (id, empresa_id),
    CONSTRAINT chk_patio_situacoes_cor CHECK (cor ~ '^#[0-9A-Fa-f]{6}$')
);
CREATE UNIQUE INDEX uq_patio_situacao_padrao_empresa
    ON patio_situacoes (empresa_id) WHERE padrao = TRUE AND ativo = TRUE;

CREATE TABLE patio_diarios (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    data_diario DATE NOT NULL,
    estado VARCHAR(12) NOT NULL DEFAULT 'ABERTO'
        CHECK (estado IN ('ABERTO', 'FECHADO')),
    aberto_por BIGINT,
    aberto_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fechado_por BIGINT,
    fechado_em TIMESTAMP,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT uq_patio_diarios_id_empresa UNIQUE (id, empresa_id),
    CONSTRAINT chk_patio_diarios_fechamento CHECK
        ((estado = 'ABERTO' AND fechado_em IS NULL) OR (estado = 'FECHADO' AND fechado_em IS NOT NULL))
);
CREATE INDEX idx_patio_diarios_empresa_data
    ON patio_diarios (empresa_id, data_diario DESC, estado);

CREATE TABLE patio_atividades (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    cliente_id BIGINT NOT NULL,
    veiculo_id BIGINT NOT NULL,
    orcamentista_id BIGINT NOT NULL,
    status_os_id BIGINT NOT NULL,
    situacao_id BIGINT,
    diario_id BIGINT,
    ordem_servico_id BIGINT,
    data_entrada TIMESTAMP NOT NULL,
    saida_prevista TIMESTAMP NOT NULL,
    saida_real TIMESTAMP,
    observacao_inicial VARCHAR(2000),
    estado VARCHAR(12) NOT NULL DEFAULT 'ATIVA'
        CHECK (estado IN ('ATIVA', 'CONCLUIDA', 'CANCELADA')),
    versao INTEGER NOT NULL DEFAULT 0,
    criado_por BIGINT,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_por BIGINT,
    data_atualizacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_patio_atividades_id_empresa UNIQUE (id, empresa_id),
    CONSTRAINT fk_patio_atividade_cliente_empresa FOREIGN KEY (cliente_id, empresa_id)
        REFERENCES cliente (id, empresa_id),
    CONSTRAINT fk_patio_atividade_veiculo_empresa FOREIGN KEY (veiculo_id, empresa_id)
        REFERENCES veiculos (id, empresa_id),
    CONSTRAINT fk_patio_atividade_orcamentista_empresa FOREIGN KEY (orcamentista_id, empresa_id)
        REFERENCES funcionarios (id, empresa_id),
    CONSTRAINT fk_patio_atividade_status_empresa FOREIGN KEY (status_os_id, empresa_id)
        REFERENCES status_os (id, empresa_id),
    CONSTRAINT fk_patio_atividade_situacao_empresa FOREIGN KEY (situacao_id, empresa_id)
        REFERENCES patio_situacoes (id, empresa_id),
    CONSTRAINT fk_patio_atividade_diario_empresa FOREIGN KEY (diario_id, empresa_id)
        REFERENCES patio_diarios (id, empresa_id),
    CONSTRAINT fk_patio_atividade_os_empresa FOREIGN KEY (ordem_servico_id, empresa_id)
        REFERENCES ordens_servico (id, empresa_id),
    CONSTRAINT chk_patio_atividade_datas CHECK (saida_prevista >= data_entrada)
);
CREATE INDEX idx_patio_atividades_empresa_estado ON patio_atividades (empresa_id, estado, data_entrada DESC);
CREATE INDEX idx_patio_atividades_empresa_diario ON patio_atividades (empresa_id, diario_id, situacao_id, data_entrada);
CREATE INDEX idx_patio_atividades_empresa_status ON patio_atividades (empresa_id, status_os_id, data_entrada DESC);

CREATE TABLE patio_atividade_servicos (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    atividade_id BIGINT NOT NULL,
    servico_id BIGINT NOT NULL,
    funcionario_id BIGINT,
    ordem_execucao INTEGER NOT NULL DEFAULT 0,
    situacao VARCHAR(15) NOT NULL DEFAULT 'AGUARDANDO'
        CHECK (situacao IN ('AGUARDANDO', 'EM_EXECUCAO', 'CONCLUIDO', 'CANCELADO')),
    minutos_previstos INTEGER NOT NULL DEFAULT 0 CHECK (minutos_previstos >= 0),
    criado_por BIGINT,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_patio_atividade_servico_atividade_empresa FOREIGN KEY (atividade_id, empresa_id)
        REFERENCES patio_atividades (id, empresa_id),
    CONSTRAINT fk_patio_atividade_servico_catalogo_empresa FOREIGN KEY (servico_id, empresa_id)
        REFERENCES servicos (id, empresa_id),
    CONSTRAINT fk_patio_atividade_servico_funcionario_empresa FOREIGN KEY (funcionario_id, empresa_id)
        REFERENCES funcionarios (id, empresa_id)
);
CREATE INDEX idx_patio_atividade_servicos_atividade ON patio_atividade_servicos (empresa_id, atividade_id, ordem_execucao, id);

CREATE TABLE patio_atividade_observacoes (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    atividade_id BIGINT NOT NULL,
    usuario_id BIGINT NOT NULL,
    observacao VARCHAR(2000) NOT NULL,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_patio_observacao_atividade_empresa FOREIGN KEY (atividade_id, empresa_id)
        REFERENCES patio_atividades (id, empresa_id),
    CONSTRAINT fk_patio_observacao_usuario_empresa FOREIGN KEY (usuario_id, empresa_id)
        REFERENCES usuarios (id, empresa_id),
    CONSTRAINT chk_patio_observacao_texto CHECK (length(trim(observacao)) > 0)
);
CREATE INDEX idx_patio_atividade_observacoes_historico ON patio_atividade_observacoes (empresa_id, atividade_id, data_cadastro, id);

CREATE TABLE patio_atividade_midias (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    atividade_id BIGINT NOT NULL,
    usuario_id BIGINT NOT NULL,
    nome_arquivo VARCHAR(255) NOT NULL,
    caminho_armazenamento VARCHAR(500) NOT NULL,
    tipo_mime VARCHAR(100) NOT NULL,
    tamanho_bytes BIGINT NOT NULL CHECK (tamanho_bytes > 0 AND tamanho_bytes <= 31457280),
    visibilidade VARCHAR(12) NOT NULL DEFAULT 'TODOS' CHECK (visibilidade IN ('TODOS', 'INTERNO')),
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_patio_midia_atividade_empresa FOREIGN KEY (atividade_id, empresa_id)
        REFERENCES patio_atividades (id, empresa_id),
    CONSTRAINT fk_patio_midia_usuario_empresa FOREIGN KEY (usuario_id, empresa_id)
        REFERENCES usuarios (id, empresa_id)
);
CREATE INDEX idx_patio_atividade_midias ON patio_atividade_midias (empresa_id, atividade_id, data_cadastro, id);

CREATE TABLE patio_atividade_eventos (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    atividade_id BIGINT NOT NULL,
    usuario_id BIGINT,
    tipo VARCHAR(30) NOT NULL,
    descricao VARCHAR(1000) NOT NULL,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_patio_evento_atividade_empresa FOREIGN KEY (atividade_id, empresa_id)
        REFERENCES patio_atividades (id, empresa_id),
    CONSTRAINT fk_patio_evento_usuario_empresa FOREIGN KEY (usuario_id, empresa_id)
        REFERENCES usuarios (id, empresa_id)
);
CREATE INDEX idx_patio_atividade_eventos_historico ON patio_atividade_eventos (empresa_id, atividade_id, data_cadastro DESC, id DESC);
