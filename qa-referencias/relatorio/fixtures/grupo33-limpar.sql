BEGIN;
DELETE FROM movimentacoes_estoque WHERE left(documento_numero, 5) = 'QA33_';
DELETE FROM itens_os_produtos WHERE ordem_servico_id IN (SELECT id FROM ordens_servico WHERE left(numero_os, 5) = 'QA33_');
DELETE FROM itens_os_servicos WHERE ordem_servico_id IN (SELECT id FROM ordens_servico WHERE left(numero_os, 5) = 'QA33_');
DELETE FROM ordens_servico WHERE left(numero_os, 5) = 'QA33_';
DELETE FROM cliente WHERE left(nome_completo, 5) = 'QA33_';
DELETE FROM produtos WHERE left(codigo_interno, 5) = 'QA33_';
DELETE FROM grupos_pecas WHERE left(descricao, 5) = 'QA33_';
COMMIT;
