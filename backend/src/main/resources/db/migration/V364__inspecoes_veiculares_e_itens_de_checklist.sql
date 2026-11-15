ALTER TABLE checklist
    DROP CONSTRAINT ck_checklist_tipo_veiculo;

ALTER TABLE checklist
    ADD CONSTRAINT ck_checklist_tipo_veiculo
    CHECK (tipo_veiculo IN (
        'CARRO', 'HATCH', 'SEDAN', 'SUV', 'PICKUP', 'MOTO', 'MOTO_NAKED',
        'MOTO_SCOOTER', 'MOTO_ESPORTIVA', 'MOTO_OFF_ROAD', 'CAMINHAO',
        'CAMINHAO_BAU', 'UTILITARIO', 'OUTRO'
    ));

ALTER TABLE it_checklist
    ADD COLUMN prioridade VARCHAR(10) NOT NULL DEFAULT 'ALTA',
    ADD COLUMN produto_id BIGINT REFERENCES produtos(id),
    ADD COLUMN servico_id BIGINT REFERENCES servicos(id),
    ADD CONSTRAINT ck_it_checklist_prioridade CHECK (prioridade IN ('ALTA', 'MEDIA', 'BAIXA'));

ALTER TABLE checklist ADD CONSTRAINT uq_checklist_id_empresa UNIQUE (id, id_empresa);
CREATE UNIQUE INDEX uq_veiculos_id_empresa ON veiculos (id, empresa_id);

CREATE TABLE inspecoes_veiculos (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    veiculo_id BIGINT NOT NULL,
    checklist_id BIGINT NOT NULL,
    nome_checklist_snapshot VARCHAR(255) NOT NULL,
    versao_template INTEGER NOT NULL DEFAULT 0,
    origem VARCHAR(20) NOT NULL CHECK (origem IN ('CHECK_IN', 'OS', 'ORCAMENTO', 'VEICULO')),
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDENTE', 'EM_EXECUCAO', 'EM_REVISAO', 'CONCLUIDA', 'RECUSADA')),
    prioridade VARCHAR(20) NOT NULL CHECK (prioridade IN ('NORMAL', 'PRIORITARIA', 'URGENTE')),
    inspetor VARCHAR(120) NOT NULL,
    revisor VARCHAR(120),
    prazo TIMESTAMP WITH TIME ZONE,
    visibilidade VARCHAR(30) NOT NULL CHECK (visibilidade IN ('INTERNA', 'CLIENTE_APOS_REVISAO')),
    observacoes TEXT,
    token_compartilhamento UUID UNIQUE,
    token_expira_em TIMESTAMP WITH TIME ZONE,
    resposta_cliente VARCHAR(20) CHECK (resposta_cliente IN ('APROVADO', 'RECUSADO')),
    assinatura_cliente TEXT,
    assinatura_registrada_em TIMESTAMP WITH TIME ZONE,
    resposta_ip VARCHAR(45),
    ordem_servico_id BIGINT REFERENCES ordens_servico(id),
    data_fechamento TIMESTAMP WITH TIME ZONE,
    criado_por BIGINT,
    atualizado_por BIGINT,
    data_cadastro TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    data_atualizacao TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT fk_inspecao_veiculo_empresa FOREIGN KEY (veiculo_id, empresa_id) REFERENCES veiculos(id, empresa_id),
    CONSTRAINT fk_inspecao_checklist_empresa FOREIGN KEY (checklist_id, empresa_id) REFERENCES checklist(id, id_empresa)
);

CREATE INDEX idx_inspecoes_empresa_status_data ON inspecoes_veiculos (empresa_id, status, data_atualizacao DESC);
CREATE INDEX idx_inspecoes_veiculo_data ON inspecoes_veiculos (veiculo_id, data_cadastro DESC);
CREATE INDEX idx_inspecoes_token_validade ON inspecoes_veiculos (token_compartilhamento, token_expira_em);

CREATE TABLE inspecao_itens (
    id BIGSERIAL PRIMARY KEY,
    inspecao_id BIGINT NOT NULL REFERENCES inspecoes_veiculos(id) ON DELETE CASCADE,
    item_modelo_id BIGINT REFERENCES it_checklist(id) ON DELETE SET NULL,
    descricao VARCHAR(255) NOT NULL,
    prioridade VARCHAR(10) NOT NULL CHECK (prioridade IN ('ALTA', 'MEDIA', 'BAIXA')),
    resultado VARCHAR(10) NOT NULL DEFAULT 'PENDENTE' CHECK (resultado IN ('PENDENTE', 'OK', 'NAO_OK')),
    observacao TEXT,
    produto_id BIGINT REFERENCES produtos(id),
    servico_id BIGINT REFERENCES servicos(id),
    quantidade_produto NUMERIC(10,2) NOT NULL DEFAULT 1,
    valor_produto NUMERIC(12,2) NOT NULL DEFAULT 0,
    quantidade_servico NUMERIC(10,2) NOT NULL DEFAULT 1,
    valor_servico NUMERIC(12,2) NOT NULL DEFAULT 0,
    ordem INTEGER NOT NULL,
    criado_por BIGINT,
    atualizado_por BIGINT,
    data_cadastro TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    data_atualizacao TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    versao INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_inspecao_itens_inspecao_ordem ON inspecao_itens (inspecao_id, ordem);

CREATE TABLE inspecao_evidencias (
    id BIGSERIAL PRIMARY KEY,
    inspecao_item_id BIGINT NOT NULL REFERENCES inspecao_itens(id) ON DELETE CASCADE,
    nome_arquivo VARCHAR(255) NOT NULL,
    tipo_conteudo VARCHAR(120) NOT NULL,
    tamanho_bytes BIGINT NOT NULL CHECK (tamanho_bytes > 0 AND tamanho_bytes <= 10485760),
    conteudo BYTEA NOT NULL,
    criado_por BIGINT,
    data_cadastro TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_inspecao_evidencias_item ON inspecao_evidencias (inspecao_item_id);
