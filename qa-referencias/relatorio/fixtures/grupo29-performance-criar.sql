DO $$
DECLARE
  v_fornecedor_id bigint;
  v_produto_id bigint;
BEGIN
  SELECT id INTO v_fornecedor_id
  FROM fornecedores
  WHERE empresa_id = 1 AND nome_fantasia = 'QA29 Fornecedor Alfa';
  SELECT id INTO v_produto_id
  FROM produtos
  WHERE empresa_id = 1 AND codigo_interno = 'QA29_INSUMO';

  IF v_fornecedor_id IS NULL OR v_produto_id IS NULL THEN
    RAISE EXCEPTION 'Fixture base REL-29 precisa existir antes da massa de performance.';
  END IF;
  IF EXISTS (SELECT 1 FROM lancamentos_compra WHERE numero_documento LIKE 'QA29-PERF-%') THEN
    RAISE EXCEPTION 'Marcadores QA29-PERF preexistentes; nenhuma linha foi alterada.';
  END IF;

  WITH compras AS (
    INSERT INTO lancamentos_compra (
      empresa_id, fornecedor_id, situacao, numero_documento, chave_nfe,
      data_lancamento, data_emissao, valor_total, nome_fornecedor,
      tipo_documento, nota_fiscal_frete, valor_frete
    )
    SELECT 1, v_fornecedor_id, 'ABERTA',
      'QA29-PERF-' || grupo.tamanho || '-' || lpad(grupo.item::text, 4, '0'),
      'QA29-PERF-CHAVE-' || grupo.tamanho || '-' || grupo.item,
      current_date, current_date, 1, 'QA29 Fornecedor Alfa',
      'QA29_PERF', false, 0
    FROM (
      SELECT CASE WHEN n <= 10 THEN 10 WHEN n <= 110 THEN 100 ELSE 1000 END AS tamanho,
        CASE WHEN n <= 10 THEN n WHEN n <= 110 THEN n - 10 ELSE n - 110 END AS item
      FROM generate_series(1, 1110) AS n
    ) grupo
    RETURNING id
  )
  INSERT INTO itens_lancamento_compra (
    lancamento_id, produto_id, descricao, cfop, numero_os, quantidade,
    valor_unitario, desconto, valor_total
  )
  SELECT id, v_produto_id, 'QA29 item de performance', '5102', 'QA29-PERF-OS',
    1, 1, 0, 1
  FROM compras;
END $$;
