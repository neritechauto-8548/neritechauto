BEGIN;

DO $$
DECLARE
    qa_usuario_id BIGINT;
    qa_empresa_id BIGINT;
    qa_cliente_id BIGINT;
    qa_funcionario_id BIGINT;
    status_id BIGINT;
    tipo_documento_id BIGINT;
    ordem_sem_id BIGINT;
    ordem_com_id BIGINT;
    fatura_id BIGINT;
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'Fixtures REL-10 somente podem ser inseridas no banco DEV nerisys.';
    END IF;

    SELECT id, empresa_id INTO qa_usuario_id, qa_empresa_id
      FROM usuarios WHERE email = 'qa.admin@neritech.test';
    IF qa_usuario_id IS NULL OR qa_empresa_id <> 1 THEN
        RAISE EXCEPTION 'Conta QA DEV esperada não encontrada na empresa 1.';
    END IF;

    SELECT id INTO qa_cliente_id FROM cliente WHERE empresa_id = qa_empresa_id ORDER BY id LIMIT 1;
    SELECT id INTO qa_funcionario_id FROM funcionarios
      WHERE empresa_id = qa_empresa_id AND coalesce(status, 'ATIVO') NOT IN ('INATIVO', 'DESLIGADO')
      ORDER BY id LIMIT 1;
    IF qa_cliente_id IS NULL OR qa_funcionario_id IS NULL THEN
        RAISE EXCEPTION 'É necessário existir um cliente e funcionário ativos na empresa QA.';
    END IF;

    IF EXISTS (SELECT 1 FROM ordens_servico WHERE empresa_id = qa_empresa_id
               AND numero_os IN ('TESTE_MVP_OS10_SEM', 'TESTE_MVP_OS10_FIN'))
       OR EXISTS (SELECT 1 FROM fin_tipos_documento WHERE empresa_id = qa_empresa_id AND sigla = 'QA10')
       OR EXISTS (SELECT 1 FROM status_os WHERE empresa_id = qa_empresa_id AND codigo = 'QA_OS_FIN_10')
       OR EXISTS (SELECT 1 FROM fin_faturas WHERE empresa_id = qa_empresa_id AND numero_fatura = 'TESTE_MVP_OS10_FIN_FAT')
       OR EXISTS (SELECT 1 FROM fin_contas_receber WHERE empresa_id = qa_empresa_id AND numero_titulo = 'TESTE_MVP_OS10_FIN_TITULO')
       OR EXISTS (SELECT 1 FROM orcamentos WHERE numero_orcamento = 'TESTE_MVP_OS10_ORC') THEN
        RAISE EXCEPTION 'Já há registros com os marcadores exclusivos das fixtures REL-10; interrompido sem sobrescrever.';
    END IF;

    INSERT INTO status_os (empresa_id, nome, codigo, finaliza_os, ativo)
    VALUES (qa_empresa_id, 'Teste QA - Finalizada', 'QA_OS_FIN_10', TRUE, TRUE)
    RETURNING id INTO status_id;

    INSERT INTO fin_tipos_documento (empresa_id, sigla, descricao, gera_financeiro, ativo)
    VALUES (qa_empresa_id, 'QA10', 'TESTE_MVP_OS10_DOCUMENTO', TRUE, TRUE)
    RETURNING id INTO tipo_documento_id;

    INSERT INTO ordens_servico (empresa_id, numero_os, cliente_id, status_id, tipo_os,
        data_abertura, data_entrega, data_aprovacao_cliente, data_fim_execucao,
        valor_total, aprovado_cliente, criado_por)
    VALUES (qa_empresa_id, 'TESTE_MVP_OS10_SEM', qa_cliente_id, status_id, 'ORCAMENTO',
        TIMESTAMP '2026-12-01 09:00:00', TIMESTAMP '2026-12-03 10:00:00',
        TIMESTAMP '2026-12-02 09:00:00', TIMESTAMP '2026-12-04 17:00:00',
        200.00, TRUE, qa_usuario_id)
    RETURNING id INTO ordem_sem_id;

    INSERT INTO ordens_servico (empresa_id, numero_os, cliente_id, status_id, tipo_os,
        data_abertura, data_entrega, data_aprovacao_cliente, data_fim_execucao,
        valor_total, aprovado_cliente, criado_por)
    VALUES (qa_empresa_id, 'TESTE_MVP_OS10_FIN', qa_cliente_id, status_id, 'ORCAMENTO',
        TIMESTAMP '2026-12-01 09:30:00', TIMESTAMP '2026-12-05 10:00:00',
        TIMESTAMP '2026-12-05 11:00:00', TIMESTAMP '2026-12-06 17:00:00',
        100.00, TRUE, qa_usuario_id)
    RETURNING id INTO ordem_com_id;

    INSERT INTO orcamentos (ordem_servico_id, numero_orcamento, tipo_orcamento,
        valor_servicos, valor_produtos, valor_total, status, responsavel_orcamento_id, criado_por)
    VALUES (ordem_com_id, 'TESTE_MVP_OS10_ORC', 'SIMPLES', 80.00, 20.00, 100.00,
        'APROVADO', qa_funcionario_id, qa_usuario_id);

    INSERT INTO fin_faturas (empresa_id, numero_fatura, cliente_id, ordem_servico_id,
        tipo_fatura, data_emissao, data_vencimento, valor_servicos, valor_produtos,
        valor_descontos, valor_total, status, criado_por)
    VALUES (qa_empresa_id, 'TESTE_MVP_OS10_FIN_FAT', qa_cliente_id, ordem_com_id,
        'SERVICO', DATE '2026-12-05', DATE '2026-12-20', 80.00, 20.00,
        5.00, 95.00, 'ABERTA', qa_usuario_id)
    RETURNING id INTO fatura_id;

    INSERT INTO fin_contas_receber (empresa_id, numero_titulo, cliente_id, fatura_id,
        tipo_titulo, data_emissao, data_vencimento, valor_nominal, descricao,
        tipo_favorecido, tipo_documento_id, criado_por)
    VALUES (qa_empresa_id, 'TESTE_MVP_OS10_FIN_TITULO', qa_cliente_id, fatura_id,
        'FATURA', DATE '2026-12-05', DATE '2026-12-20', 95.00,
        'Fixture descartável REL-10 OS x Financeiro', 'CLIENTE', tipo_documento_id, qa_usuario_id);
END $$;

COMMIT;
