-- Substitui os vínculos N:N por um grupo por usuário e colunas S/N no grupo.
CREATE TABLE grupos_usuarios (
    id BIGSERIAL PRIMARY KEY,
    empresa_id BIGINT NOT NULL REFERENCES empresa(id),
    descricao VARCHAR(120) NOT NULL,
    sistema BOOLEAN NOT NULL DEFAULT FALSE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP,
    criado_por BIGINT,
    atualizado_por BIGINT,
    versao INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT uk_grupos_usuarios_empresa_descricao UNIQUE (empresa_id, descricao),
    CONSTRAINT uk_grupos_usuarios_empresa_id UNIQUE (empresa_id, id)
);

-- Cada permissão cadastrada passa a ser uma coluna explícita do grupo.
DO $$
DECLARE
    permissao RECORD;
    coluna TEXT;
BEGIN
    FOR permissao IN SELECT DISTINCT valor FROM permissoes WHERE valor IS NOT NULL LOOP
        coluna := trim(both '_' from regexp_replace(lower(permissao.valor), '[^a-z0-9]+', '_', 'g'));
        IF coluna = '' THEN
            RAISE EXCEPTION 'Permissão sem nome de coluna: %', permissao.valor;
        END IF;
        IF length(coluna) > 55 THEN
            coluna := left(coluna, 46) || '_' || substr(md5(permissao.valor), 1, 8);
        END IF;
        EXECUTE format('ALTER TABLE grupos_usuarios ADD COLUMN %I CHAR(1) NOT NULL DEFAULT ''N'' CHECK (%I IN (''S'',''N''))', coluna, coluna);
    END LOOP;
END $$;

-- Migra os grupos existentes mantendo nomes e permissões. No caso de usuários
-- com mais de um vínculo legado, fica o primeiro grupo determinístico; o novo
-- modelo não permite múltiplos grupos por usuário.
INSERT INTO grupos_usuarios (id, empresa_id, descricao, sistema, ativo, data_cadastro, data_atualizacao, criado_por, atualizado_por, versao)
SELECT f.id, f.empresa_id, left(f.nome, 120), f.sistema, f.ativo,
       COALESCE(f.data_cadastro, CURRENT_TIMESTAMP), f.data_atualizacao, f.criado_por, f.atualizado_por, COALESCE(f.versao, 0)
FROM funcoes f;

-- Toda empresa inicia com um grupo administrativo padrão; ele recebe S em
-- todas as permissões cadastradas logo abaixo.
INSERT INTO grupos_usuarios (empresa_id, descricao, sistema, ativo)
SELECT e.id, 'ADMINISTRADOR', TRUE, TRUE
FROM empresa e
WHERE NOT EXISTS (
    SELECT 1 FROM grupos_usuarios g
    WHERE g.empresa_id = e.id
      AND upper(g.descricao) IN ('ADMIN', 'ADMINISTRADOR', 'SUPER_ADMIN')
);

DO $$
DECLARE
    permissao RECORD;
    coluna TEXT;
BEGIN
    FOR permissao IN SELECT DISTINCT id, valor FROM permissoes WHERE valor IS NOT NULL LOOP
        coluna := trim(both '_' from regexp_replace(lower(permissao.valor), '[^a-z0-9]+', '_', 'g'));
        IF length(coluna) > 55 THEN
            coluna := left(coluna, 46) || '_' || substr(md5(permissao.valor), 1, 8);
        END IF;
        EXECUTE format(
            'UPDATE grupos_usuarios g SET %I = ''S'' WHERE EXISTS (' ||
            'SELECT 1 FROM funcoes_permissoes fp WHERE fp.funcao_id=g.id AND fp.permissao_id=$1)', coluna)
        USING permissao.id;
    END LOOP;
    -- Grupos administrativos predefinidos conservam acesso administrativo total.
    FOR permissao IN SELECT DISTINCT valor FROM permissoes WHERE valor IS NOT NULL LOOP
        coluna := trim(both '_' from regexp_replace(lower(permissao.valor), '[^a-z0-9]+', '_', 'g'));
        IF length(coluna) > 55 THEN
            coluna := left(coluna, 46) || '_' || substr(md5(permissao.valor), 1, 8);
        END IF;
        EXECUTE format('UPDATE grupos_usuarios SET %I = ''S'' WHERE upper(descricao) IN (''ADMIN'',''ADMINISTRADOR'',''SUPER_ADMIN'')', coluna);
    END LOOP;
END $$;

ALTER TABLE usuarios ADD COLUMN grupo_id BIGINT;
UPDATE usuarios u SET grupo_id = (
    SELECT uf.funcao_id FROM usuarios_funcoes uf WHERE uf.usuario_id = u.id ORDER BY uf.funcao_id LIMIT 1
);

-- Usuários sem grupo legado recebem um grupo sem permissões, sem concessões implícitas.
DO $$
DECLARE empresa RECORD;
DECLARE novo_grupo_id BIGINT;
BEGIN
    FOR empresa IN SELECT DISTINCT empresa_id FROM usuarios WHERE grupo_id IS NULL LOOP
        INSERT INTO grupos_usuarios (empresa_id, descricao, sistema, ativo)
        VALUES (empresa.empresa_id, 'Acesso restrito - migração', FALSE, TRUE)
        RETURNING id INTO novo_grupo_id;
        UPDATE usuarios SET grupo_id = novo_grupo_id WHERE empresa_id = empresa.empresa_id AND grupo_id IS NULL;
    END LOOP;
END $$;

ALTER TABLE usuarios ALTER COLUMN grupo_id SET NOT NULL;
ALTER TABLE usuarios ADD CONSTRAINT fk_usuarios_grupo_empresa
    FOREIGN KEY (empresa_id, grupo_id) REFERENCES grupos_usuarios (empresa_id, id);
CREATE INDEX idx_usuarios_empresa_grupo ON usuarios (empresa_id, grupo_id);

SELECT setval('grupos_usuarios_id_seq', COALESCE((SELECT MAX(id) FROM grupos_usuarios), 1));

DROP TABLE usuarios_funcoes;
DROP TABLE funcoes_permissoes;
DROP TABLE funcoes;
