CREATE SEQUENCE cotacoes_seq START WITH 1 INCREMENT BY 1;
CREATE TABLE cotacoes (
  id BIGINT PRIMARY KEY DEFAULT nextval('cotacoes_seq'),
  empresa_id BIGINT NOT NULL REFERENCES empresa(id),
  funcionario_id BIGINT NOT NULL REFERENCES funcionarios(id),
  data_criacao DATE NOT NULL,
  vincular_marca_modelo BOOLEAN NOT NULL DEFAULT FALSE,
  situacao VARCHAR(20) NOT NULL DEFAULT 'CONFIGURANDO',
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT ck_cotacoes_situacao CHECK (situacao IN ('CONFIGURANDO','ENVIADA','FINALIZADA','CANCELADA'))
);
CREATE INDEX idx_cotacoes_empresa_data ON cotacoes(empresa_id, data_criacao DESC);

CREATE SEQUENCE itens_cotacao_seq START WITH 1 INCREMENT BY 1;
CREATE TABLE itens_cotacao (
  id BIGINT PRIMARY KEY DEFAULT nextval('itens_cotacao_seq'),
  cotacao_id BIGINT NOT NULL REFERENCES cotacoes(id) ON DELETE CASCADE,
  produto_id BIGINT REFERENCES produtos(id),
  ordem_servico_id BIGINT REFERENCES ordens_servico(id),
  numero_os VARCHAR(30),
  tipo_item VARCHAR(10) NOT NULL CHECK (tipo_item IN ('PECA','INSUMO','SERVICO')),
  descricao TEXT NOT NULL,
  codigo_interno VARCHAR(50),
  fabricante VARCHAR(255),
  marca_modelo VARCHAR(255),
  quantidade NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (quantidade > 0),
  ordem INTEGER NOT NULL DEFAULT 0,
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_itens_cotacao_id_cotacao ON itens_cotacao(cotacao_id, ordem);

CREATE TABLE cotacao_item_fornecedores (
  item_cotacao_id BIGINT NOT NULL REFERENCES itens_cotacao(id) ON DELETE CASCADE,
  fornecedor_id BIGINT NOT NULL REFERENCES fornecedores(id),
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (item_cotacao_id, fornecedor_id)
);
