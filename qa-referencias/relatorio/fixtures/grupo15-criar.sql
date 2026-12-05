BEGIN;

DO $$
BEGIN
    IF current_database() <> 'nerisys' OR inet_server_port() <> 5432 OR current_schema() <> 'public' THEN
        RAISE EXCEPTION 'Fixture REL-15 somente pode ser criada no PostgreSQL DEV nerisys/public.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1)
       OR NOT EXISTS (SELECT 1 FROM usuarios WHERE email='qa.admin02@neritech.test' AND empresa_id=2) THEN
        RAISE EXCEPTION 'Contas QA DEV das empresas esperadas não foram encontradas.';
    END IF;
    IF EXISTS (SELECT 1 FROM cliente WHERE nome_completo LIKE 'QA15\_%' ESCAPE '\')
       OR EXISTS (SELECT 1 FROM ordens_servico WHERE numero_os LIKE 'QA15\_%' ESCAPE '\')
       OR EXISTS (SELECT 1 FROM status_os WHERE codigo LIKE 'QA_OS\_%\_15%' ESCAPE '\') THEN
        RAISE EXCEPTION 'Marcadores QA15 já existem; nenhum registro foi sobrescrito.';
    END IF;
END $$;

INSERT INTO status_os (empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,criado_por)
SELECT dados.empresa_id,dados.nome,dados.codigo,dados.finaliza_os,dados.cancela_os,TRUE,u.id
FROM (VALUES
    (1,'QA 15 - Aberta','QA_OS_ABERTO_15',FALSE,FALSE),
    (1,'QA 15 - Finalizada','QA_OS_FECHADO_15',TRUE,FALSE),
    (1,'QA 15 - Cancelada','QA_OS_CANCELADO_15',FALSE,TRUE),
    (2,'QA 15 - Aberta B','QA_OS_ABERTO_15_B',FALSE,FALSE)
) AS dados(empresa_id,nome,codigo,finaliza_os,cancela_os)
JOIN usuarios u ON u.empresa_id=dados.empresa_id
 AND u.email=CASE dados.empresa_id WHEN 1 THEN 'qa.admin@neritech.test' ELSE 'qa.admin02@neritech.test' END;

INSERT INTO cliente (empresa_id,tipo_cliente,nome_completo,status,criado_por)
SELECT dados.empresa_id,'PESSOA_FISICA',dados.nome,dados.status,u.id
FROM (VALUES
    (1,'QA15_SEM_OS','ATIVO'),
    (1,'=1+1 QA15_CLIENTE_FORMULA','ATIVO'),
    (1,'QA15_OS_ABERTA','ATIVO'),
    (1,'QA15_OS_AUTORIZADA','ATIVO'),
    (1,'QA15_OS_FECHADA_REPARO','ATIVO'),
    (1,'QA15_OS_FECHADA_ORCAMENTO','ATIVO'),
    (1,'QA15_OS_LIMITE_INICIO','ATIVO'),
    (1,'QA15_OS_LIMITE_FIM','ATIVO'),
    (1,'QA15_TIPO_REVISAO','ATIVO'),
    (1,'QA15_TIPO_DIAGNOSTICO','ATIVO'),
    (1,'QA15_TIPO_MANUTENCAO','ATIVO'),
    (1,'QA15_TIPO_CORTESIA','ATIVO'),
    (1,'QA15_TIPO_PERDA_TOTAL','ATIVO'),
    (1,'QA15_OS_FORA_PERIODO','ATIVO'),
    (1,'QA15_OS_OUTRO_TIPO_RECALL','ATIVO'),
    (1,'QA15_OS_VENDA_DIRETA','ATIVO'),
    (1,'QA15_OS_CANCELADA','ATIVO'),
    (1,'QA15_CLIENTE_INATIVO','INATIVO'),
    (2,'QA15_CLIENTE_TENANT_02','ATIVO')
) AS dados(empresa_id,nome,status)
JOIN usuarios u ON u.empresa_id=dados.empresa_id
 AND u.email=CASE dados.empresa_id WHEN 1 THEN 'qa.admin@neritech.test' ELSE 'qa.admin02@neritech.test' END;

INSERT INTO ordens_servico (
    empresa_id,numero_os,cliente_id,status_id,tipo_os,data_cadastro,data_abertura,
    aprovado_cliente,valor_total,criado_por
)
SELECT dados.empresa_id,
       dados.numero_os,
       c.id,
       st.id,
       dados.tipo_os,
       CURRENT_DATE + dados.dias + TIME '10:00',
       CURRENT_DATE + dados.dias + TIME '10:00',
       dados.aprovado_cliente,
       0,
       u.id
FROM (VALUES
    (1,'QA15_OPEN_01','QA15_OS_ABERTA','QA_OS_ABERTO_15','ORCAMENTO',-2,FALSE),
    (1,'QA15_AUTH_01','QA15_OS_AUTORIZADA','QA_OS_ABERTO_15','GARANTIA',-2,TRUE),
    (1,'QA15_CLOSE_REP','QA15_OS_FECHADA_REPARO','QA_OS_FECHADO_15','REPARO',-2,TRUE),
    (1,'QA15_CLOSE_QTE','QA15_OS_FECHADA_ORCAMENTO','QA_OS_FECHADO_15','ORCAMENTO',-2,TRUE),
    (1,'QA15_START_BOUND','QA15_OS_LIMITE_INICIO','QA_OS_ABERTO_15','ORCAMENTO',-30,FALSE),
    (1,'QA15_END_BOUND','QA15_OS_LIMITE_FIM','QA_OS_ABERTO_15','ORCAMENTO',0,FALSE),
    (1,'QA15_REV','QA15_TIPO_REVISAO','QA_OS_ABERTO_15','REVISAO',-2,FALSE),
    (1,'QA15_DIAG','QA15_TIPO_DIAGNOSTICO','QA_OS_ABERTO_15','DIAGNOSTICO',-2,FALSE),
    (1,'QA15_MANT','QA15_TIPO_MANUTENCAO','QA_OS_ABERTO_15','MANUTENCAO',-2,FALSE),
    (1,'QA15_CORT','QA15_TIPO_CORTESIA','QA_OS_ABERTO_15','CORTESIA',-2,FALSE),
    (1,'QA15_PERDA','QA15_TIPO_PERDA_TOTAL','QA_OS_ABERTO_15','PERDA_TOTAL',-2,FALSE),
    (1,'QA15_OLD_01','QA15_OS_FORA_PERIODO','QA_OS_ABERTO_15','ORCAMENTO',-400,FALSE),
    (1,'QA15_RECALL_01','QA15_OS_OUTRO_TIPO_RECALL','QA_OS_ABERTO_15','RECALL',-2,FALSE),
    (1,'QA15_SALE_01','QA15_OS_VENDA_DIRETA','QA_OS_ABERTO_15','VENDA_PRODUTO',-2,FALSE),
    (1,'QA15_CANCEL_01','QA15_OS_CANCELADA','QA_OS_CANCELADO_15','ORCAMENTO',-2,FALSE),
    (2,'QA15_TENANTB_01','QA15_CLIENTE_TENANT_02','QA_OS_ABERTO_15_B','ORCAMENTO',-2,FALSE)
) AS dados(empresa_id,numero_os,cliente,tipo_status,tipo_os,dias,aprovado_cliente)
JOIN cliente c ON c.nome_completo=dados.cliente AND c.empresa_id=dados.empresa_id
JOIN status_os st ON st.codigo=dados.tipo_status AND st.empresa_id=dados.empresa_id
JOIN usuarios u ON u.empresa_id=dados.empresa_id
 AND u.email=CASE dados.empresa_id WHEN 1 THEN 'qa.admin@neritech.test' ELSE 'qa.admin02@neritech.test' END;

COMMIT;
