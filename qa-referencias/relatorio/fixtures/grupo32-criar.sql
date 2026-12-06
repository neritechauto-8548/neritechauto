BEGIN;
DO $$
DECLARE
  produto_persistido bigint;
  compra_id bigint;
  compra_performance_id bigint;
  item_performance integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id = 1)
     OR NOT EXISTS (SELECT 1 FROM empresa WHERE id = 2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;

  SELECT id INTO produto_persistido
  FROM produtos
  WHERE empresa_id = 1 AND ativo = true
  ORDER BY id
  LIMIT 1;
  IF produto_persistido IS NULL THEN
    RAISE EXCEPTION 'Produto persistido ativo da empresa QA A não encontrado.';
  END IF;

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, data_lancamento, data_emissao,
    valor_total, nome_fornecedor
  ) VALUES (1, 'AUTORIZADA', 'QA32_CORE_A', current_date, current_date, 850, 'QA32 Fornecedor A')
  RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (lancamento_id, produto_id, descricao, quantidade, valor_unitario, valor_total, unidade)
  VALUES (compra_id, produto_persistido, 'QA32 item produto persistido', 85, 10, 850, 'UN');

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, data_lancamento, data_emissao,
    valor_total, nome_fornecedor
  ) VALUES (1, 'AUTORIZADA', 'QA32_CORE_B1', current_date, current_date, 60, 'QA32 Fornecedor B')
  RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (lancamento_id, descricao, quantidade, valor_unitario, valor_total, unidade)
  VALUES (compra_id, 'QA32 Produto B', 6, 10, 60, 'UN');

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, data_lancamento, data_emissao,
    valor_total, nome_fornecedor
  ) VALUES (1, 'AUTORIZADA', 'QA32_CORE_B2', current_date, current_date, 40, 'QA32 Fornecedor B')
  RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (lancamento_id, descricao, quantidade, valor_unitario, valor_total, unidade)
  VALUES (compra_id, ' qa32 produto b ', 4, 10, 40, 'UN');

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, data_lancamento, data_emissao,
    valor_total, nome_fornecedor
  ) VALUES (1, 'AUTORIZADA', 'QA32_CORE_C', current_date, current_date, 50, 'QA32 Fornecedor C')
  RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (lancamento_id, descricao, quantidade, valor_unitario, valor_total, unidade)
  VALUES (compra_id, 'QA32 Produto C', 5, 10, 50, 'UN');

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, data_lancamento, data_emissao,
    valor_total, nome_fornecedor
  ) VALUES (1, 'AUTORIZADA', 'QA32_LANCAMENTO', current_date - 1, current_date - 5, 20, 'QA32 Fornecedor data')
  RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (lancamento_id, descricao, quantidade, valor_unitario, valor_total, unidade)
  VALUES (compra_id, 'QA32 somente data lançamento', 2, 10, 20, 'UN');

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, data_lancamento, data_emissao,
    valor_total, nome_fornecedor
  ) VALUES (1, 'AUTORIZADA', 'QA32_EMISSAO', current_date - 5, current_date - 2, 30, 'QA32 Fornecedor data')
  RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (lancamento_id, descricao, quantidade, valor_unitario, valor_total, unidade)
  VALUES (compra_id, 'QA32 somente data emissão', 3, 10, 30, 'UN');

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, data_lancamento, data_emissao,
    valor_total, nome_fornecedor
  ) VALUES (1, 'AUTORIZADA', 'QA32_PERFORMANCE', current_date - 31, current_date - 32, 1000, 'QA32 Fornecedor Performance')
  RETURNING id INTO compra_performance_id;
  FOR item_performance IN 1..1000 LOOP
    INSERT INTO itens_lancamento_compra (lancamento_id, descricao, quantidade, valor_unitario, valor_total, unidade)
    VALUES (
      compra_performance_id,
      'QA32 PERF ' || lpad(item_performance::text, 4, '0'),
      1, 1, 1, 'UN'
    );
  END LOOP;

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, data_lancamento, data_emissao,
    valor_total, nome_fornecedor
  ) VALUES (2, 'AUTORIZADA', 'QA32_EMPRESA_B', current_date, current_date, 9990, 'QA32 Fornecedor Empresa B')
  RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (lancamento_id, descricao, quantidade, valor_unitario, valor_total, unidade)
  VALUES (compra_id, 'QA32 somente tenant B', 999, 10, 9990, 'UN');
END $$;
COMMIT;
