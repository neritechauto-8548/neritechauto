DELETE FROM itens_lancamento_compra
WHERE lancamento_id IN (
  SELECT id FROM lancamentos_compra WHERE numero_documento LIKE 'QA29-PERF-%'
);

DELETE FROM lancamentos_compra
WHERE numero_documento LIKE 'QA29-PERF-%';
