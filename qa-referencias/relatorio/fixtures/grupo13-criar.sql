BEGIN;

DO $$
DECLARE
    qa_usuario_id BIGINT;
    qa_empresa_id BIGINT;
    cliente_id BIGINT;
    vendedor_a_id BIGINT;
    vendedor_b_id BIGINT;
    documento_a_id BIGINT;
    documento_b_id BIGINT;
    ordem_id BIGINT;
    teste RECORD;
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'Fixtures REL-13 somente podem ser inseridas no PostgreSQL DEV nerisys.';
    END IF;

    SELECT id, empresa_id INTO qa_usuario_id, qa_empresa_id
      FROM usuarios WHERE email = 'qa.admin@neritech.test';
    IF qa_usuario_id IS NULL OR qa_empresa_id <> 1 THEN
        RAISE EXCEPTION 'Conta QA DEV esperada não encontrada na empresa 1.';
    END IF;
    IF EXISTS (SELECT 1 FROM ordens_servico WHERE empresa_id = qa_empresa_id AND numero_os LIKE 'QA_VD13_%')
       OR EXISTS (SELECT 1 FROM fin_contas_receber WHERE empresa_id = qa_empresa_id AND numero_titulo LIKE 'QA_VD13_%')
       OR EXISTS (SELECT 1 FROM funcionarios WHERE empresa_id = qa_empresa_id AND matricula IN ('REL13A','REL13B'))
       OR EXISTS (SELECT 1 FROM fin_tipos_documento WHERE empresa_id = qa_empresa_id AND sigla IN ('REL13A','REL13B')) THEN
        RAISE EXCEPTION 'Marcadores REL-13 já existem; nada foi sobrescrito.';
    END IF;

    SELECT id INTO cliente_id FROM cliente WHERE empresa_id = qa_empresa_id ORDER BY id LIMIT 1;
    IF cliente_id IS NULL THEN
        RAISE EXCEPTION 'Fixtures REL-13 exigem cliente existente no tenant QA.';
    END IF;

    INSERT INTO funcionarios (empresa_id, matricula, nome_completo, status, criado_por)
    VALUES (qa_empresa_id, 'REL13A', '=1+1 REL13 Vendedor QA A', 'ATIVO', qa_usuario_id)
    RETURNING id INTO vendedor_a_id;
    INSERT INTO funcionarios (empresa_id, matricula, nome_completo, status, criado_por)
    VALUES (qa_empresa_id, 'REL13B', 'REL13 Vendedor QA B', 'ATIVO', qa_usuario_id)
    RETURNING id INTO vendedor_b_id;

    INSERT INTO fin_tipos_documento (empresa_id, sigla, descricao, gera_financeiro, ativo, criado_por)
    VALUES (qa_empresa_id, 'REL13A', 'REL13 Documento QA A', TRUE, TRUE, qa_usuario_id)
    RETURNING id INTO documento_a_id;
    INSERT INTO fin_tipos_documento (empresa_id, sigla, descricao, gera_financeiro, ativo, criado_por)
    VALUES (qa_empresa_id, 'REL13B', 'REL13 Documento QA B', TRUE, TRUE, qa_usuario_id)
    RETURNING id INTO documento_b_id;

    FOR teste IN
        SELECT * FROM (VALUES
            ('QA_VD13_SEM', 'AUTORIZADA', vendedor_b_id, 100.00::numeric, current_date - 1),
            ('QA_VD13_OK', 'AUTORIZADA', vendedor_a_id, 200.00::numeric, current_date - 1),
            ('QA_VD13_DIV', 'AUTORIZADA', vendedor_b_id, 300.00::numeric, current_date - 1),
            ('QA_VD13_CAN', 'CANCELADA', vendedor_a_id, 50.00::numeric, current_date - 1),
            ('QA_VD13_ABERTA', 'ABERTA', vendedor_b_id, 75.00::numeric, NULL::date),
            ('QA_VD13_DIV_A', 'AUTORIZADA', vendedor_a_id, 150.00::numeric, current_date - 1)
        ) AS dados(numero, situacao, vendedor, valor, data_autorizacao)
    LOOP
        INSERT INTO ordens_servico (
            empresa_id, numero_os, cliente_id, tipo_os, situacao_venda, consultor_responsavel_id,
            data_cadastro, data_abertura, data_aprovacao_cliente, aprovado_cliente, valor_total, criado_por
        ) VALUES (
            qa_empresa_id, teste.numero, cliente_id, 'VENDA_PRODUTO', teste.situacao, teste.vendedor,
            current_date - 2 + TIME '10:00', current_date - 2 + TIME '10:00',
            CASE WHEN teste.data_autorizacao IS NULL THEN NULL ELSE teste.data_autorizacao + TIME '11:00' END,
            teste.situacao IN ('AUTORIZADA','CANCELADA'), teste.valor, qa_usuario_id
        ) RETURNING id INTO ordem_id;

        INSERT INTO itens_os_produtos (
            ordem_servico_id, empresa_id, descricao, quantidade, valor_unitario,
            valor_total, valor_final, aprovado_cliente, criado_por
        ) VALUES (
            ordem_id, qa_empresa_id, 'Produto de teste REL-13', 1.00,
            teste.valor, teste.valor, teste.valor, TRUE, qa_usuario_id
        );
    END LOOP;

    INSERT INTO fin_contas_receber (
        empresa_id, numero_titulo, cliente_id, tipo_titulo, data_emissao, data_vencimento,
        valor_nominal, valor_pendente, status, descricao, criado_por, tipo_favorecido, tipo_documento_id
    ) VALUES
        (qa_empresa_id, 'QA_VD13_OK', cliente_id, 'VENDA_BALCAO', current_date - 2, current_date + 30,
         200.00, 200.00, 'ABERTO', 'Título financeiro REL-13 conciliado', qa_usuario_id, 'CLIENTE', documento_a_id),
        (qa_empresa_id, 'QA_VD13_ABERTA', cliente_id, 'VENDA_BALCAO', current_date - 2, current_date + 30,
         70.00, 70.00, 'ABERTO', 'Título financeiro REL-13 venda aberta divergente', qa_usuario_id, 'CLIENTE', documento_b_id),
        (qa_empresa_id, 'QA_VD13_DIV', cliente_id, 'VENDA_BALCAO', current_date - 2, current_date + 30,
         250.00, 250.00, 'ABERTO', 'Título financeiro REL-13 divergente', qa_usuario_id, 'CLIENTE', documento_a_id),
        (qa_empresa_id, 'QA_VD13_DIV_A', cliente_id, 'VENDA_BALCAO', current_date - 2, current_date + 30,
         100.00, 100.00, 'ABERTO', 'Título financeiro REL-13 divergente vendedor A', qa_usuario_id, 'CLIENTE', documento_a_id),
        (qa_empresa_id, 'QA_VD13_CAN', cliente_id, 'VENDA_BALCAO', current_date - 2, current_date + 30,
         40.00, 40.00, 'ABERTO', 'Título financeiro REL-13 venda cancelada divergente', qa_usuario_id, 'CLIENTE', documento_b_id);
END $$;

COMMIT;
