BEGIN;
DELETE FROM itens_lancamento_compra
WHERE lancamento_id IN (SELECT id FROM lancamentos_compra WHERE left(numero_documento, 5) = 'QA32_');
DELETE FROM lancamentos_compra WHERE left(numero_documento, 5) = 'QA32_';
COMMIT;
