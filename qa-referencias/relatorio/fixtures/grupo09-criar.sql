BEGIN;
DO $$ BEGIN
 IF current_database()<>'nerisys' OR inet_server_port()<>5434 OR current_schema()<>'public' THEN RAISE EXCEPTION 'Banco não autorizado'; END IF;
 IF NOT EXISTS(SELECT 1 FROM usuarios WHERE id=14 AND empresa_id=12) THEN RAISE EXCEPTION 'Empresa divergente'; END IF;
 IF EXISTS(SELECT 1 FROM ordens_servico WHERE numero_os='TESTE_MVP_MD09_1114' AND empresa_id=12) THEN RAISE EXCEPTION 'Fixture já existe; verificar antes de criar'; END IF;
END $$;
WITH nova AS (
 INSERT INTO ordens_servico(empresa_id,numero_os,cliente_id,status_id,tipo_os,data_abertura,data_aprovacao_cliente,aprovado_cliente,valor_total,valor_produtos,valor_servicos,criado_por)
 VALUES(12,'TESTE_MVP_MD09_1114',6,10,'ORCAMENTO','2026-11-14 10:00','2026-11-14 10:30',true,175.50,50,125.50,14) RETURNING id
), produto AS (
 INSERT INTO itens_os_produtos(empresa_id,ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,valor_final,preco_custo,criado_por)
 SELECT 12,id,'TESTE_MVP_MD09_PRODUTO',2,25,50,50,10,14 FROM nova RETURNING id
)
INSERT INTO itens_os_servicos(empresa_id,ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,valor_final,criado_por)
SELECT 12,id,'TESTE_MVP_MD09_SERVICO',1,125.50,125.50,125.50,14 FROM nova;
COMMIT;
