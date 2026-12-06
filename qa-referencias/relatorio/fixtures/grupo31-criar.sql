DO $$
DECLARE
  fornecedor_a bigint;
  fornecedor_b bigint;
  funcionario_a bigint;
  funcionario_b bigint;
  ordem_servico_a bigint;
  numero_os_a varchar(30);
  cotacao_configurando bigint;
  cotacao_enviada bigint;
  cotacao_finalizada bigint;
  cotacao_cancelada bigint;
  cotacao_performance bigint;
  cotacao_b bigint;
  item_com_os bigint;
  item_empresa_b bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id = 1)
     OR NOT EXISTS (SELECT 1 FROM empresa WHERE id = 2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;

  IF EXISTS (SELECT 1 FROM fornecedores WHERE nome_fantasia IN ('QA31 Fornecedor A', 'QA31 Fornecedor B'))
     OR EXISTS (SELECT 1 FROM itens_cotacao WHERE position('QA31' in descricao) > 0) THEN
    RAISE EXCEPTION 'Marcadores QA31 já existem; nenhum registro foi alterado.';
  END IF;

  SELECT id INTO funcionario_a
    FROM funcionarios WHERE empresa_id = 1 ORDER BY id LIMIT 1;
  SELECT id INTO funcionario_b
    FROM funcionarios WHERE empresa_id = 2 ORDER BY id LIMIT 1;
  SELECT os.id, os.numero_os INTO ordem_servico_a, numero_os_a
    FROM ordens_servico os
    JOIN veiculos v ON v.id = os.veiculo_id AND v.empresa_id = os.empresa_id
    WHERE os.empresa_id = 1
    ORDER BY os.id LIMIT 1;
  IF funcionario_a IS NULL OR funcionario_b IS NULL OR ordem_servico_a IS NULL THEN
    RAISE EXCEPTION 'Dados sintéticos DEV obrigatórios (funcionário/O.S. com veículo) não estão disponíveis.';
  END IF;

  INSERT INTO fornecedores (empresa_id, nome_fantasia, razao_social, ativo)
  VALUES (1, 'QA31 Fornecedor A', 'QA31 Fornecedor A Ltda', true)
  RETURNING id INTO fornecedor_a;

  INSERT INTO fornecedores (empresa_id, nome_fantasia, razao_social, ativo)
  VALUES (2, 'QA31 Fornecedor B', 'QA31 Fornecedor B Ltda', true)
  RETURNING id INTO fornecedor_b;

  INSERT INTO cotacoes (empresa_id, funcionario_id, data_criacao, situacao)
  VALUES (1, funcionario_a, current_date, 'CONFIGURANDO')
  RETURNING id INTO cotacao_configurando;
  INSERT INTO cotacoes (empresa_id, funcionario_id, data_criacao, situacao)
  VALUES (1, funcionario_a, current_date, 'ENVIADA')
  RETURNING id INTO cotacao_enviada;
  INSERT INTO cotacoes (empresa_id, funcionario_id, data_criacao, situacao)
  VALUES (1, funcionario_a, current_date, 'FINALIZADA')
  RETURNING id INTO cotacao_finalizada;
  INSERT INTO cotacoes (empresa_id, funcionario_id, data_criacao, situacao)
  VALUES (1, funcionario_a, current_date, 'CANCELADA')
  RETURNING id INTO cotacao_cancelada;
  INSERT INTO cotacoes (empresa_id, funcionario_id, data_criacao, situacao)
  VALUES (1, funcionario_a, current_date, 'FINALIZADA')
  RETURNING id INTO cotacao_performance;
  INSERT INTO cotacoes (empresa_id, funcionario_id, data_criacao, situacao)
  VALUES (2, funcionario_b, current_date, 'CONFIGURANDO')
  RETURNING id INTO cotacao_b;

  INSERT INTO itens_cotacao (
    cotacao_id, ordem_servico_id, numero_os, tipo_item, descricao, quantidade, ordem
  ) VALUES (
    cotacao_configurando, ordem_servico_a, numero_os_a, 'PECA', '=1+1 QA31 item com O.S.', 2, 1
  ) RETURNING id INTO item_com_os;

  INSERT INTO itens_cotacao (cotacao_id, tipo_item, descricao, quantidade, ordem)
  VALUES (cotacao_configurando, 'PECA', 'QA31 item sem vínculo', 3, 2);

  INSERT INTO cotacao_item_fornecedores (item_cotacao_id, fornecedor_id)
  VALUES (item_com_os, fornecedor_a);

  INSERT INTO itens_cotacao (cotacao_id, tipo_item, descricao, quantidade, ordem)
  VALUES
    (cotacao_enviada, 'PECA', 'QA31 situação ENVIADA', 1, 1),
    (cotacao_finalizada, 'SERVICO', 'QA31 situação FINALIZADA', 1, 1),
    (cotacao_cancelada, 'INSUMO', 'QA31 situação CANCELADA', 1, 1);

  INSERT INTO itens_cotacao (cotacao_id, tipo_item, descricao, quantidade, ordem)
  SELECT cotacao_performance, 'PECA', 'QA31 PERF ' || n, 1, n
  FROM generate_series(1, 1000) AS n;

  INSERT INTO itens_cotacao (cotacao_id, tipo_item, descricao, quantidade, ordem)
  VALUES (cotacao_b, 'PECA', 'QA31 item empresa B', 1, 1)
  RETURNING id INTO item_empresa_b;

  INSERT INTO cotacao_item_fornecedores (item_cotacao_id, fornecedor_id)
  VALUES (item_empresa_b, fornecedor_b);
END $$;
