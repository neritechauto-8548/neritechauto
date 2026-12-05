BEGIN;

DO $$
BEGIN
    IF current_database() <> 'nerisys' OR inet_server_port() <> 5432 OR current_schema() <> 'public' THEN
        RAISE EXCEPTION 'Limpeza REL-15 somente pode ocorrer no PostgreSQL DEV nerisys/public.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1)
       OR NOT EXISTS (SELECT 1 FROM usuarios WHERE email='qa.admin02@neritech.test' AND empresa_id=2) THEN
        RAISE EXCEPTION 'Contas QA DEV não confirmadas; limpeza interrompida.';
    END IF;
END $$;

DELETE FROM ordens_servico WHERE numero_os LIKE 'QA15\_%' ESCAPE '\';
DELETE FROM cliente WHERE nome_completo LIKE 'QA15\_%' ESCAPE '\'
    OR nome_completo='=1+1 QA15_CLIENTE_FORMULA';
DELETE FROM status_os WHERE codigo IN (
    'QA_OS_ABERTO_15','QA_OS_FECHADO_15','QA_OS_CANCELADO_15','QA_OS_ABERTO_15_B'
);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cliente WHERE nome_completo LIKE 'QA15\_%' ESCAPE '\'
               OR nome_completo='=1+1 QA15_CLIENTE_FORMULA')
       OR EXISTS (SELECT 1 FROM ordens_servico WHERE numero_os LIKE 'QA15\_%' ESCAPE '\')
       OR EXISTS (SELECT 1 FROM status_os WHERE codigo IN (
           'QA_OS_ABERTO_15','QA_OS_FECHADO_15','QA_OS_CANCELADO_15','QA_OS_ABERTO_15_B')) THEN
        RAISE EXCEPTION 'A limpeza REL-15 deixou registros QA residuais.';
    END IF;
END $$;

COMMIT;
