ALTER TABLE usuarios ADD COLUMN login VARCHAR(80);

UPDATE usuarios
SET login = 'u' || id::text
WHERE login IS NULL;

ALTER TABLE usuarios ALTER COLUMN login SET NOT NULL;
ALTER TABLE usuarios ADD CONSTRAINT ck_usuarios_login_formato
    CHECK (login = lower(login) AND login ~ '^[a-z0-9._-]{3,80}$');
ALTER TABLE usuarios ADD CONSTRAINT uk_usuarios_login_empresa UNIQUE (empresa_id, login);

CREATE INDEX idx_funcionarios_usuario_empresa
    ON funcionarios (empresa_id, usuario_id)
    WHERE usuario_id IS NOT NULL;
