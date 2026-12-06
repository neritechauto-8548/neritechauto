DO $$
DECLARE
  fornecedor_id bigint;
  produto_peca_id bigint;
  produto_insumo_id bigint;
  compra_id bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id = 1)
     OR NOT EXISTS (SELECT 1 FROM empresa WHERE id = 2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;

  SELECT id INTO produto_peca_id
  FROM produtos
  WHERE empresa_id = 1 AND tipo_produto = 'PECA' AND ativo = true
  ORDER BY id
  LIMIT 1;
  IF produto_peca_id IS NULL THEN
    RAISE EXCEPTION 'Produto de peça existente da empresa QA A não encontrado.';
  END IF;

  INSERT INTO fornecedores (empresa_id, nome_fantasia, razao_social, ativo)
  VALUES (1, 'QA29 Fornecedor Alfa', 'QA29 Fornecedor Alfa Ltda', true)
  RETURNING id INTO fornecedor_id;

  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (1, 'QA29_INSUMO', 'QA29 Insumo de teste', 10, 15, 'INSUMO')
  RETURNING id INTO produto_insumo_id;

  INSERT INTO lancamentos_compra (
    empresa_id, fornecedor_id, situacao, numero_documento, chave_nfe,
    data_lancamento, data_emissao, valor_total, nome_fornecedor,
    tipo_documento, nota_fiscal_frete, valor_frete
  ) VALUES (
    1, fornecedor_id, 'ABERTA', 'QA29_DOC_ABERTA', 'QA29_CHAVE_ABERTA_012345',
    current_date, current_date - 2, 12, 'QA29 Fornecedor Alfa',
    'QA29_NFE', true, 2
  ) RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (
    lancamento_id, produto_id, descricao, cfop, numero_os, quantidade,
    valor_unitario, desconto, valor_total
  ) VALUES (
    compra_id, produto_peca_id, '=1+1 QA29 Peça fórmula', '5102', 'QA29-OS-01',
    1, 10, 0, 10
  );

  INSERT INTO lancamentos_compra (
    empresa_id, fornecedor_id, situacao, numero_documento, chave_nfe,
    data_lancamento, data_emissao, valor_total, nome_fornecedor,
    tipo_documento, nota_fiscal_frete, valor_frete
  ) VALUES (
    1, fornecedor_id, 'AUTORIZADA', 'QA29_DOC_AUTORIZADA', 'QA29_CHAVE_AUTORIZADA',
    current_date, current_date - 4, 20, 'QA29 Fornecedor Alfa',
    'QA29_NFE', false, 0
  ) RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (
    lancamento_id, produto_id, descricao, cfop, numero_os, quantidade,
    valor_unitario, desconto, valor_total
  ) VALUES (
    compra_id, produto_insumo_id, 'QA29 Insumo autorizado', '5405', 'QA29-OS-02',
    1, 20, 0, 20
  );

  INSERT INTO lancamentos_compra (
    empresa_id, fornecedor_id, situacao, numero_documento, chave_nfe,
    data_lancamento, data_emissao, valor_total, nome_fornecedor,
    tipo_documento, nota_fiscal_frete, valor_frete
  ) VALUES (
    1, fornecedor_id, 'CANCELADA', 'QA29_DOC_CANCELADA', 'QA29_CHAVE_CANCELADA',
    current_date, current_date - 1, 5, 'QA29 Fornecedor Alfa',
    'QA29_NFE', false, 0
  ) RETURNING id INTO compra_id;
  INSERT INTO itens_lancamento_compra (
    lancamento_id, produto_id, descricao, cfop, numero_os, quantidade,
    valor_unitario, desconto, valor_total
  ) VALUES (
    compra_id, produto_peca_id, 'QA29 Peça cancelada', '5102', 'QA29-OS-03',
    1, 5, 0, 5
  );

  INSERT INTO lancamentos_compra (
    empresa_id, situacao, numero_documento, chave_nfe,
    data_lancamento, data_emissao, valor_total, nome_fornecedor,
    tipo_documento, nota_fiscal_frete, valor_frete
  ) VALUES (
    2, 'ABERTA', 'QA29_DOC_EMPRESA_B', 'QA29_CHAVE_EMPRESA_B',
    current_date, current_date, 8.5, 'QA29 Fornecedor Empresa B',
    'QA29_NFE', true, 8.5
  );
END $$;
