DELETE FROM cotacoes c
WHERE EXISTS (
  SELECT 1 FROM itens_cotacao i
  WHERE i.cotacao_id = c.id AND position('QA31' in i.descricao) > 0
);

DELETE FROM fornecedores
WHERE (empresa_id = 1 AND nome_fantasia = 'QA31 Fornecedor A')
   OR (empresa_id = 2 AND nome_fantasia = 'QA31 Fornecedor B');
