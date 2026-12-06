BEGIN;
DELETE FROM movimentacoes_estoque WHERE left(documento_numero,5)='QA35_';
DELETE FROM estoques WHERE produto_id IN (SELECT id FROM produtos WHERE left(codigo_interno,5)='QA35_');
DELETE FROM produtos WHERE left(codigo_interno,5)='QA35_';
COMMIT;
