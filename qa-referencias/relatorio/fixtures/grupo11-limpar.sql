BEGIN;

DO $$
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'Fixtures REL-11 somente podem ser removidas do PostgreSQL DEV nerisys.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1) THEN
        RAISE EXCEPTION 'Conta QA DEV não confirmada; limpeza interrompida.';
    END IF;
END $$;

DELETE FROM fin_contas_receber
 WHERE empresa_id=1 AND numero_titulo='TESTE_MVP_OS11_TIT1';
DELETE FROM fin_nfe
 WHERE chave_nfe IN (SELECT lpad(('991100000'||i)::text,44,'0') FROM generate_series(1,8) i);
DELETE FROM fin_faturas
 WHERE empresa_id=1 AND numero_fatura LIKE 'TESTE_MVP_OS11_%';
DELETE FROM ordens_servico
 WHERE empresa_id=1 AND numero_os LIKE 'TESTE_MVP_OS11_%';
DELETE FROM status_os
 WHERE empresa_id=1 AND codigo IN ('QA_OS_ABERTO_11','QA_OS_FECHADO_11','QA_OS_CANCEL_11');

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM ordens_servico WHERE empresa_id=1 AND numero_os LIKE 'TESTE_MVP_OS11_%')
       OR EXISTS (SELECT 1 FROM fin_faturas WHERE empresa_id=1 AND numero_fatura LIKE 'TESTE_MVP_OS11_%')
       OR EXISTS (SELECT 1 FROM fin_contas_receber WHERE empresa_id=1 AND numero_titulo LIKE 'TESTE_MVP_OS11_%')
       OR EXISTS (SELECT 1 FROM fin_nfe WHERE chave_nfe IN (SELECT lpad(('991100000'||i)::text,44,'0') FROM generate_series(1,8) i))
       OR EXISTS (SELECT 1 FROM status_os WHERE empresa_id=1 AND codigo IN ('QA_OS_ABERTO_11','QA_OS_FECHADO_11','QA_OS_CANCEL_11')) THEN
        RAISE EXCEPTION 'Ainda existem resíduos das fixtures REL-11 após a limpeza.';
    END IF;
END $$;

COMMIT;
