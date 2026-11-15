CREATE TABLE configuracoes_boleto_mensagens (
    id BIGSERIAL PRIMARY KEY,
    configuracao_boleto_id BIGINT NOT NULL REFERENCES configuracoes_boleto_contas_bancarias(id) ON DELETE CASCADE,
    sequencia INTEGER NOT NULL,
    mensagem VARCHAR(500) NOT NULL,
    CONSTRAINT uk_configuracao_boleto_mensagem UNIQUE (configuracao_boleto_id, sequencia)
);

CREATE INDEX idx_configuracoes_boleto_mensagens_config ON configuracoes_boleto_mensagens (configuracao_boleto_id, sequencia);
