BEGIN;

DO $$
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'Fixtures REL-10 somente podem ser removidas do banco DEV nerisys.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM usuarios WHERE email = 'qa.admin@neritech.test' AND empresa_id = 1) THEN
        RAISE EXCEPTION 'Conta QA DEV não confirmada; limpeza interrompida.';
    END IF;
END $$;

DELETE FROM fin_contas_receber
 WHERE empresa_id = 1 AND numero_titulo = 'TESTE_MVP_OS10_FIN_TITULO';
DELETE FROM fin_faturas
 WHERE empresa_id = 1 AND numero_fatura = 'TESTE_MVP_OS10_FIN_FAT';
DELETE FROM orcamentos
 WHERE numero_orcamento = 'TESTE_MVP_OS10_ORC';
DELETE FROM ordens_servico
 WHERE empresa_id = 1 AND numero_os IN ('TESTE_MVP_OS10_SEM', 'TESTE_MVP_OS10_FIN');
DELETE FROM status_os
 WHERE empresa_id = 1 AND codigo = 'QA_OS_FIN_10';
DELETE FROM fin_tipos_documento
 WHERE empresa_id = 1 AND sigla = 'QA10';

COMMIT;
