BEGIN;
DELETE FROM itens_os_produtos WHERE empresa_id=12 AND descricao='TESTE_MVP_MD09_PRODUTO' AND ordem_servico_id IN(SELECT id FROM ordens_servico WHERE empresa_id=12 AND numero_os='TESTE_MVP_MD09_1114');
DELETE FROM itens_os_servicos WHERE empresa_id=12 AND descricao='TESTE_MVP_MD09_SERVICO' AND ordem_servico_id IN(SELECT id FROM ordens_servico WHERE empresa_id=12 AND numero_os='TESTE_MVP_MD09_1114');
DELETE FROM ordens_servico WHERE empresa_id=12 AND numero_os='TESTE_MVP_MD09_1114';
COMMIT;
SELECT count(*) AS residuos FROM ordens_servico WHERE empresa_id=12 AND numero_os='TESTE_MVP_MD09_1114';
