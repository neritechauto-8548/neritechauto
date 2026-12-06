BEGIN;
DO $$
DECLARE
  produto_a bigint;
  produto_b bigint;
  entrega_a bigint;
  devolucao_a bigint;
  entrega_b bigint;
  entrega_empresa_b bigint;
  entrega_perf bigint;
  item_formula bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id=1)
     OR NOT EXISTS (SELECT 1 FROM empresa WHERE id=2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;

  INSERT INTO produtos (empresa_id,codigo_interno,nome,preco_custo,preco_venda,tipo_produto)
  VALUES (1,'QA34_PRODUTO_A','QA34 Produto A',1,2,'PECA') RETURNING id INTO produto_a;
  INSERT INTO produtos (empresa_id,codigo_interno,nome,preco_custo,preco_venda,tipo_produto)
  VALUES (2,'QA34_PRODUTO_B','QA34 Produto empresa B',1,2,'PECA') RETURNING id INTO produto_b;

  INSERT INTO entregas_materiais (empresa_id,tipo,data_operacao,entregue_por,recebido_por)
  VALUES (1,'ENTREGA',current_date+30,'QA34_ESTOQUISTA_A','QA34_FUNCIONARIO_A') RETURNING id INTO entrega_a;
  INSERT INTO entregas_materiais (empresa_id,tipo,data_operacao,entregue_por,recebido_por)
  VALUES (1,'DEVOLUCAO',current_date+30,'QA34_ESTOQUISTA_A','QA34_FUNCIONARIO_A') RETURNING id INTO devolucao_a;
  INSERT INTO entregas_materiais (empresa_id,tipo,data_operacao,entregue_por,recebido_por)
  VALUES (1,'ENTREGA',current_date+30,'QA34_ESTOQUISTA_B','QA34_FUNCIONARIO_B') RETURNING id INTO entrega_b;
  INSERT INTO entregas_materiais (empresa_id,tipo,data_operacao,entregue_por,recebido_por)
  VALUES (2,'ENTREGA',current_date+30,'QA34_ESTOQUISTA_TENANT_B','QA34_FUNCIONARIO_TENANT_B') RETURNING id INTO entrega_empresa_b;
  INSERT INTO entregas_materiais (empresa_id,tipo,data_operacao,entregue_por,recebido_por)
  VALUES (1,'ENTREGA',current_date+365,'QA34_ESTOQUISTA_PERF','QA34_FUNCIONARIO_PERF') RETURNING id INTO entrega_perf;

  INSERT INTO itens_entregas_materiais (
    entrega_id,produto_id,tipo_produto,numero_os,descricao,codigo_interno,
    quantidade_solicitada,quantidade,valor_unitario
  ) VALUES (
    entrega_a,produto_a,'INSUMO','QA34_OS_001','=QA34_FORMULA','QA34_INSUMO_A',12,12,50
  ) RETURNING id INTO item_formula;
  INSERT INTO itens_entregas_materiais (
    entrega_id,produto_id,tipo_produto,numero_os,descricao,codigo_interno,
    quantidade_solicitada,quantidade,valor_unitario
  ) VALUES (entrega_a,produto_a,'INSUMO','QA34_OS_002','QA34 Insumo B','QA34_INSUMO_B',3,3,20);
  INSERT INTO itens_entregas_materiais (
    entrega_id,produto_id,item_entrega_origem_id,tipo_produto,numero_os,descricao,codigo_interno,
    quantidade_solicitada,quantidade,valor_unitario
  ) VALUES (devolucao_a,produto_a,item_formula,'INSUMO','QA34_OS_001','=QA34_FORMULA','QA34_INSUMO_A',2,2,50);
  INSERT INTO itens_entregas_materiais (
    entrega_id,produto_id,tipo_produto,numero_os,descricao,codigo_interno,
    quantidade_solicitada,quantidade,valor_unitario
  ) VALUES (entrega_b,produto_a,'INSUMO','QA34_OS_003','QA34 Insumo C','QA34_INSUMO_C',4,4,10);
  INSERT INTO itens_entregas_materiais (
    entrega_id,produto_id,tipo_produto,numero_os,descricao,codigo_interno,
    quantidade_solicitada,quantidade,valor_unitario
  ) VALUES (entrega_empresa_b,produto_b,'INSUMO','QA34_OS_TENANT_B','QA34 Tenant B','QA34_TENANT_B',7,7,10);

  INSERT INTO itens_entregas_materiais (
    entrega_id,produto_id,tipo_produto,numero_os,descricao,codigo_interno,
    quantidade_solicitada,quantidade,valor_unitario
  )
  SELECT entrega_perf,produto_a,'PECA','QA34_PERF_OS',
         'QA34 Performance '||lpad(n::text,4,'0'),
         'QA34_PERF_'||lpad(n::text,4,'0'),1,1,1
    FROM generate_series(1,1000) AS n;
END $$;
COMMIT;
