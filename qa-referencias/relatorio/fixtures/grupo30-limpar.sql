DELETE FROM itens_devolvidos_fornecedor
WHERE pedido_id IN (
  SELECT id FROM pedidos_fornecedor
  WHERE empresa_id IN (1, 2)
    AND numero_pedido BETWEEN 900030 AND 900033
    AND responsavel = 'QA30'
);

DELETE FROM creditos_fornecedor
WHERE pedido_id IN (
  SELECT id FROM pedidos_fornecedor
  WHERE empresa_id IN (1, 2)
    AND numero_pedido BETWEEN 900030 AND 900033
    AND responsavel = 'QA30'
)
  AND left(numero_documento, 5) = 'QA30_';

DELETE FROM pedidos_fornecedor
WHERE empresa_id IN (1, 2)
  AND numero_pedido BETWEEN 900030 AND 900033
  AND responsavel = 'QA30';

DELETE FROM produtos
WHERE codigo_interno IN ('QA30_PROD_A', 'QA30_PROD_B', 'QA30_PROD_PERF');

DELETE FROM fornecedores
WHERE (empresa_id = 1 AND nome_fantasia = 'QA30 Fornecedor A')
   OR (empresa_id = 2 AND nome_fantasia = 'QA30 Fornecedor B');
