ALTER TABLE questionario
    ADD COLUMN mensagem_inicial TEXT,
    ADD COLUMN mensagem_final TEXT;

ALTER TABLE it_questionario
    DROP CONSTRAINT IF EXISTS it_questionario_tp_itquestionario_check;
ALTER TABLE it_questionario
    ADD CONSTRAINT ck_it_questionario_tipo
    CHECK (tp_itquestionario IN ('SN','AV','AB','UE','ME','CL','CO'));

ALTER TABLE pesquisa_resposta_itens
    DROP CONSTRAINT IF EXISTS ck_pesquisa_resposta_tipo;
ALTER TABLE pesquisa_resposta_itens
    ADD CONSTRAINT ck_pesquisa_resposta_tipo
    CHECK (pergunta_tipo IN ('SN','AV','AB','UE','ME','CL','CO'));

CREATE SEQUENCE IF NOT EXISTS seq_it_questionario_opcoes_id START WITH 1 INCREMENT BY 1;
CREATE TABLE it_questionario_opcoes (
    id BIGINT PRIMARY KEY DEFAULT nextval('seq_it_questionario_opcoes_id'),
    pergunta_id BIGINT NOT NULL,
    ds_opcao VARCHAR(120) NOT NULL,
    sequencia INTEGER NOT NULL,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT fk_it_questionario_opcao_pergunta FOREIGN KEY (pergunta_id)
        REFERENCES it_questionario(id) ON DELETE CASCADE,
    CONSTRAINT uq_it_questionario_opcao_sequencia UNIQUE (pergunta_id, sequencia)
);
CREATE INDEX idx_it_questionario_opcao_pergunta
    ON it_questionario_opcoes (pergunta_id, sequencia);
