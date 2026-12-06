DO $$
DECLARE
  fornecedor_a bigint;
  fornecedor_b bigint;
  produto_a bigint;
  produto_b bigint;
  produto_performance bigint;
  pedido_a bigint;
  pedido_b bigint;
  pedido_performance bigint;
  pedido_sem_credito bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id = 1)
     OR NOT EXISTS (SELECT 1 FROM empresa WHERE id = 2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;

  IF EXISTS (SELECT 1 FROM fornecedores WHERE left(nome_fantasia, 5) = 'QA30_')
     OR EXISTS (SELECT 1 FROM produtos WHERE left(codigo_interno, 5) = 'QA30_')
     OR EXISTS (SELECT 1 FROM pedidos_fornecedor WHERE numero_pedido BETWEEN 900030 AND 900033)
     OR EXISTS (
       SELECT 1 FROM itens_devolvidos_fornecedor d
       JOIN pedidos_fornecedor p ON p.id = d.pedido_id
       WHERE p.numero_pedido BETWEEN 900030 AND 900033
     ) THEN
    RAISE EXCEPTION 'Marcadores QA30 já existem; nenhum registro foi alterado.';
  END IF;

  INSERT INTO fornecedores (empresa_id, nome_fantasia, razao_social, ativo)
  VALUES (1, 'QA30 Fornecedor A', 'QA30 Fornecedor A Ltda', true)
  RETURNING id INTO fornecedor_a;

  INSERT INTO fornecedores (empresa_id, nome_fantasia, razao_social, ativo)
  VALUES (2, 'QA30 Fornecedor B', 'QA30 Fornecedor B Ltda', true)
  RETURNING id INTO fornecedor_b;

  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (1, 'QA30_PROD_A', '=1+1 QA30 Peça A', 10, 15, 'PECA')
  RETURNING id INTO produto_a;

  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (2, 'QA30_PROD_B', 'QA30 Peça Empresa B', 10, 15, 'PECA')
  RETURNING id INTO produto_b;

  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (1, 'QA30_PROD_PERF', 'QA30 Peça Performance', 10, 15, 'PECA')
  RETURNING id INTO produto_performance;

  INSERT INTO pedidos_fornecedor (empresa_id, fornecedor_id, numero_pedido, responsavel, status)
  VALUES (1, fornecedor_a, 900030, 'QA30', 'RECEBIDO')
  RETURNING id INTO pedido_a;

  INSERT INTO pedidos_fornecedor (empresa_id, fornecedor_id, numero_pedido, responsavel, status)
  VALUES (2, fornecedor_b, 900031, 'QA30', 'RECEBIDO')
  RETURNING id INTO pedido_b;

  INSERT INTO pedidos_fornecedor (empresa_id, fornecedor_id, numero_pedido, responsavel, status)
  VALUES (1, fornecedor_a, 900032, 'QA30', 'RECEBIDO')
  RETURNING id INTO pedido_performance;

  INSERT INTO pedidos_fornecedor (empresa_id, fornecedor_id, numero_pedido, responsavel, status)
  VALUES (1, fornecedor_a, 900033, 'QA30', 'RECEBIDO')
  RETURNING id INTO pedido_sem_credito;

  INSERT INTO itens_devolvidos_fornecedor (
    empresa_id, fornecedor_id, pedido_id, produto_id, chave_nfe, quantidade, valor, data_cadastro
  ) VALUES
    (1, fornecedor_a, pedido_a, produto_a, 'QA30_NFE_A_01', 2, 50, current_date + time '10:00'),
    (1, fornecedor_a, pedido_a, produto_a, 'QA30_NFE_A_02', 1, 30, current_date - interval '2 days');

  INSERT INTO itens_devolvidos_fornecedor (
    empresa_id, fornecedor_id, pedido_id, produto_id, chave_nfe, quantidade, valor, data_cadastro
  ) VALUES
    (2, fornecedor_b, pedido_b, produto_b, 'QA30_NFE_B_01', 1, 40, current_date + time '10:00');

  INSERT INTO itens_devolvidos_fornecedor (
    empresa_id, fornecedor_id, pedido_id, produto_id, chave_nfe, quantidade, valor, data_cadastro
  ) VALUES
    (1, fornecedor_a, pedido_sem_credito, produto_a, 'QA30_NFE_SEM_CREDITO_01', 1, 20, current_date + time '10:00');

  INSERT INTO creditos_fornecedor (empresa_id, fornecedor_id, pedido_id, numero_documento, valor)
  VALUES
    (1, fornecedor_a, pedido_a, 'QA30_CREDITO_A_01', 50),
    (1, fornecedor_a, pedido_a, 'QA30_CREDITO_A_02', 25),
    (2, fornecedor_b, pedido_b, 'QA30_CREDITO_B_01', 30),
    (1, fornecedor_a, pedido_performance, 'QA30_CREDITO_PERF', 1000);

  INSERT INTO itens_devolvidos_fornecedor (
    empresa_id, fornecedor_id, pedido_id, produto_id, chave_nfe, quantidade, valor, data_cadastro
  )
  SELECT 1, fornecedor_a, pedido_performance, produto_performance,
         'QA30_NFE_PERF_' || lpad(n::text, 4, '0'), 1, 1,
         (current_date - interval '60 days') + time '10:00'
  FROM generate_series(1, 1000) AS n;
END $$;
