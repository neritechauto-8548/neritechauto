DELETE FROM itens_lancamento_compra
WHERE lancamento_id IN (
  SELECT id FROM lancamentos_compra WHERE numero_documento LIKE 'QA29_DOC_%'
)
OR produto_id IN (
  SELECT id FROM produtos WHERE codigo_interno = 'QA29_INSUMO'
);

DELETE FROM lancamentos_compra
WHERE numero_documento LIKE 'QA29_DOC_%';

DELETE FROM produtos
WHERE codigo_interno = 'QA29_INSUMO';

DELETE FROM fornecedores
WHERE nome_fantasia = 'QA29 Fornecedor Alfa'
  AND empresa_id = 1;
