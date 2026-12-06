BEGIN;
DO $$
DECLARE
  grupo_qa bigint;
  area_qa bigint;
  produto_a bigint;
  produto_b bigint;
  produto_c bigint;
  produto_b_empresa bigint;
  produto_formula bigint;
  cliente_a bigint;
  cliente_b bigint;
  cliente_c bigint;
  cliente_empresa_b bigint;
  os_a bigint;
  os_b bigint;
  os_c bigint;
  os_empresa_b bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id = 1)
     OR NOT EXISTS (SELECT 1 FROM empresa WHERE id = 2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;

  SELECT id INTO area_qa
  FROM departamentos_contabio
  WHERE empresa_id = 1 AND ativo = true
  ORDER BY id
  LIMIT 1;
  IF area_qa IS NULL THEN
    RAISE EXCEPTION 'Área ativa da empresa QA A não encontrada.';
  END IF;

  INSERT INTO grupos_pecas (empresa_id, area_id, descricao)
  VALUES (1, area_qa, 'QA33_ Grupo sem vínculo') RETURNING id INTO grupo_qa;

  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (1, 'QA33_PECA_A', 'QA33 Peça A', 10, 20, 'PECA') RETURNING id INTO produto_a;
  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (1, 'QA33_PECA_B', 'QA33 Peça B', 10, 20, 'PECA') RETURNING id INTO produto_b;
  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (1, 'QA33_PECA_C', 'QA33 Peça C', 10, 20, 'PECA') RETURNING id INTO produto_c;
  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (2, 'QA33_TENANT_B', 'QA33 Peça Empresa B', 10, 20, 'PECA') RETURNING id INTO produto_b_empresa;
  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  VALUES (1, 'QA33_CSV_FORMULA', '=QA33_FORMULA', 1, 2, 'PECA') RETURNING id INTO produto_formula;

  INSERT INTO movimentacoes_estoque (
    empresa_id, produto_id, tipo_movimentacao, quantidade, quantidade_anterior,
    quantidade_atual, valor_unitario, valor_total, documento_numero,
    data_movimentacao, usuario_responsavel
  ) VALUES
    (1, produto_a, 'SAIDA', 85, 100, 15, 10, 850, 'QA33_PECA_A', (current_date + interval '30 days')::timestamp, 1),
    (1, produto_b, 'SAIDA', 10, 100, 90, 10, 100, 'QA33_PECA_B', (current_date + interval '30 days')::timestamp, 1),
    (1, produto_c, 'SAIDA', 5, 100, 95, 10, 50, 'QA33_PECA_C', (current_date + interval '30 days')::timestamp, 1),
    (1, produto_a, 'ENTRADA', 900, 15, 915, 10, 9000, 'QA33_ENTRADA_IGNORADA', (current_date + interval '30 days')::timestamp, 1),
    (2, produto_b_empresa, 'SAIDA', 7, 20, 13, 10, 70, 'QA33_TENANT_B', (current_date + interval '30 days')::timestamp, 1),
    (1, produto_formula, 'SAIDA', 1, 5, 4, 1, 1, 'QA33_CSV_FORMULA', (current_date + interval '29 days')::timestamp, 1);

  INSERT INTO produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, tipo_produto)
  SELECT 1, 'QA33_PERF_' || lpad(n::text, 4, '0'), 'QA33 Performance ' || lpad(n::text, 4, '0'), 1, 2, 'PECA'
  FROM generate_series(1, 1000) AS n;

  INSERT INTO movimentacoes_estoque (
    empresa_id, produto_id, tipo_movimentacao, quantidade, quantidade_anterior,
    quantidade_atual, valor_unitario, valor_total, documento_numero,
    data_movimentacao, usuario_responsavel
  )
  SELECT 1, p.id, 'SAIDA', 1, 2, 1, 1, 1,
         'QA33_PERF_' || substring(p.codigo_interno from 11),
         (current_date + interval '365 days')::timestamp, 1
  FROM produtos p
  WHERE p.empresa_id = 1 AND left(p.codigo_interno, 10) = 'QA33_PERF_';

  INSERT INTO cliente (empresa_id, tipo_cliente, nome_completo)
  VALUES (1, 'PESSOA_FISICA', 'QA33_CLIENTE_A') RETURNING id INTO cliente_a;
  INSERT INTO cliente (empresa_id, tipo_cliente, nome_completo)
  VALUES (1, 'PESSOA_FISICA', 'QA33_CLIENTE_B') RETURNING id INTO cliente_b;
  INSERT INTO cliente (empresa_id, tipo_cliente, nome_completo)
  VALUES (1, 'PESSOA_FISICA', 'QA33_CLIENTE_C') RETURNING id INTO cliente_c;
  INSERT INTO cliente (empresa_id, tipo_cliente, nome_completo)
  VALUES (2, 'PESSOA_FISICA', 'QA33_CLIENTE_EMPRESA_B') RETURNING id INTO cliente_empresa_b;

  INSERT INTO ordens_servico (empresa_id, cliente_id, numero_os, tipo_os, valor_total, data_cadastro)
  VALUES (1, cliente_a, 'QA33_OS_A', 'MANUTENCAO', 1700, (current_date + interval '30 days')::timestamp) RETURNING id INTO os_a;
  INSERT INTO ordens_servico (empresa_id, cliente_id, numero_os, tipo_os, valor_total, data_cadastro)
  VALUES (1, cliente_b, 'QA33_OS_B', 'MANUTENCAO', 200, (current_date + interval '30 days')::timestamp) RETURNING id INTO os_b;
  INSERT INTO ordens_servico (empresa_id, cliente_id, numero_os, tipo_os, valor_total, data_cadastro)
  VALUES (1, cliente_c, 'QA33_OS_C', 'MANUTENCAO', 100, (current_date + interval '30 days')::timestamp) RETURNING id INTO os_c;
  INSERT INTO ordens_servico (empresa_id, cliente_id, numero_os, tipo_os, valor_total, data_cadastro)
  VALUES (2, cliente_empresa_b, 'QA33_OS_EMPRESA_B', 'MANUTENCAO', 100, (current_date + interval '30 days')::timestamp) RETURNING id INTO os_empresa_b;

  INSERT INTO itens_os_produtos (empresa_id, ordem_servico_id, produto_id, descricao, quantidade, valor_unitario, valor_total, valor_final)
  VALUES
    (1, os_a, produto_a, 'QA33 Peça A', 85, 10, 850, 850),
    (1, os_b, produto_b, 'QA33 Peça B', 10, 10, 100, 100),
    (1, os_c, produto_c, 'QA33 Peça C', 5, 10, 50, 50),
    (2, os_empresa_b, produto_b_empresa, 'QA33 Peça Empresa B', 7, 10, 70, 70);

  INSERT INTO itens_os_servicos (empresa_id, ordem_servico_id, descricao, quantidade, valor_unitario, valor_total, valor_final)
  VALUES
    (1, os_a, 'QA33 Serviço A', 85, 10, 850, 850),
    (1, os_b, 'QA33 Serviço B', 10, 10, 100, 100),
    (1, os_c, 'QA33 Serviço C', 5, 10, 50, 50),
    (2, os_empresa_b, 'QA33 Serviço Empresa B', 3, 10, 30, 30);
END $$;
COMMIT;
