ALTER TABLE acessorios_veiculo
    ADD COLUMN IF NOT EXISTS comentario VARCHAR(500);

COMMENT ON COLUMN acessorios_veiculo.comentario IS
    'Comentário padrão exibido na conferência do veículo para este acessório.';
