ALTER TABLE movimentacoes_estoque ADD COLUMN data_emissao DATE;
UPDATE movimentacoes_estoque SET data_emissao = CAST(data_movimentacao AS DATE) WHERE data_emissao IS NULL;
