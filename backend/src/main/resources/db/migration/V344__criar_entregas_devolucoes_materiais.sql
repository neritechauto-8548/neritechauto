CREATE TABLE entregas_materiais (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    tipo VARCHAR(12) NOT NULL CHECK (tipo IN ('ENTREGA', 'DEVOLUCAO')),
    data_operacao DATE NOT NULL,
    entregue_por VARCHAR(160) NOT NULL,
    recebido_por VARCHAR(160) NOT NULL,
    criado_por BIGINT REFERENCES usuarios(id),
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE itens_entregas_materiais (
    id BIGSERIAL PRIMARY KEY,
    entrega_id BIGINT NOT NULL REFERENCES entregas_materiais(id),
    produto_id BIGINT NOT NULL REFERENCES produtos(id),
    item_os_produto_id BIGINT REFERENCES itens_os_produtos(id),
    ordem_servico_id BIGINT REFERENCES ordens_servico(id),
    item_entrega_origem_id BIGINT REFERENCES itens_entregas_materiais(id),
    tipo_produto VARCHAR(12) NOT NULL CHECK (tipo_produto IN ('PECA', 'INSUMO')),
    numero_os VARCHAR(20),
    descricao VARCHAR(255) NOT NULL,
    codigo_interno VARCHAR(50),
    placa VARCHAR(12),
    quantidade_solicitada DECIMAL(10,2),
    quantidade DECIMAL(10,2) NOT NULL CHECK (quantidade > 0),
    valor_unitario DECIMAL(10,4) NOT NULL DEFAULT 0
);

CREATE INDEX idx_entregas_materiais_empresa_data ON entregas_materiais (empresa_id, data_operacao DESC, id DESC);
CREATE INDEX idx_itens_entregas_entrega ON itens_entregas_materiais (entrega_id);
CREATE INDEX idx_itens_entregas_produto ON itens_entregas_materiais (produto_id);
CREATE INDEX idx_itens_entregas_origem ON itens_entregas_materiais (item_entrega_origem_id);
