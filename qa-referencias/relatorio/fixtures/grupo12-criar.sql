BEGIN;

DO $$
DECLARE
    qa_usuario_id BIGINT;
    qa_empresa_id BIGINT;
    qa_usuario_b_id BIGINT;
    qa_empresa_b_id BIGINT;
    cliente_b_id BIGINT;
    vendedor_b_id BIGINT;
    vendedor_extra_id BIGINT;
    cliente_autorizada_id BIGINT;
    cliente_outro_id BIGINT;
    vendedor_id BIGINT;
    ordem_id BIGINT;
    teste RECORD;
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'Fixtures REL-12 somente podem ser inseridas no PostgreSQL DEV nerisys.';
    END IF;

    SELECT id, empresa_id INTO qa_usuario_id, qa_empresa_id
      FROM usuarios WHERE email = 'qa.admin@neritech.test';
    IF qa_usuario_id IS NULL OR qa_empresa_id <> 1 THEN
        RAISE EXCEPTION 'Conta QA DEV esperada não encontrada na empresa 1.';
    END IF;
    SELECT id, empresa_id INTO qa_usuario_b_id, qa_empresa_b_id
      FROM usuarios WHERE email = 'qa.admin02@neritech.test';
    IF qa_usuario_b_id IS NULL OR qa_empresa_b_id IS NULL OR qa_empresa_b_id = qa_empresa_id THEN
        RAISE EXCEPTION 'A segunda conta QA deve pertencer a outra empresa isolada.';
    END IF;

    IF EXISTS (SELECT 1 FROM cliente
               WHERE empresa_id = qa_empresa_b_id AND nome_completo = 'REL12 Cliente QA Empresa B') THEN
        RAISE EXCEPTION 'O cliente marcador REL-12 já existe na empresa QA 02; nada foi sobrescrito.';
    END IF;
    INSERT INTO cliente (empresa_id, tipo_cliente, nome_completo, status, criado_por)
    VALUES (qa_empresa_b_id, 'PESSOA_FISICA', 'REL12 Cliente QA Empresa B', 'ATIVO', qa_usuario_b_id)
    RETURNING id INTO cliente_b_id;

    SELECT id INTO vendedor_b_id FROM funcionarios
      WHERE empresa_id = qa_empresa_b_id AND coalesce(status, 'ATIVO') NOT IN ('INATIVO', 'DESLIGADO')
      ORDER BY id LIMIT 1;
    IF vendedor_b_id IS NULL THEN
        RAISE EXCEPTION 'As fixtures REL-12 exigem vendedor ativo na empresa QA 02.';
    END IF;

    SELECT id INTO cliente_autorizada_id FROM cliente WHERE empresa_id = qa_empresa_id
      ORDER BY coalesce(nullif(nome_completo,''),nullif(nome_fantasia,''),razao_social,'Cliente'), id LIMIT 1;
    SELECT id INTO cliente_outro_id FROM cliente WHERE empresa_id = qa_empresa_id
      ORDER BY coalesce(nullif(nome_completo,''),nullif(nome_fantasia,''),razao_social,'Cliente'), id OFFSET 1 LIMIT 1;
    SELECT id INTO vendedor_id FROM funcionarios
      WHERE empresa_id = qa_empresa_id AND coalesce(status, 'ATIVO') NOT IN ('INATIVO', 'DESLIGADO')
      ORDER BY id LIMIT 1;
    IF EXISTS (SELECT 1 FROM funcionarios WHERE empresa_id = qa_empresa_id AND matricula = 'REL12_VD02') THEN
        RAISE EXCEPTION 'O funcionário marcador REL-12 já existe na empresa QA 01; nada foi sobrescrito.';
    END IF;
    INSERT INTO funcionarios (empresa_id, matricula, nome_completo, status, criado_por)
    VALUES (qa_empresa_id, 'REL12_VD02', 'REL12 Vendedor QA 02', 'ATIVO', qa_usuario_id)
    RETURNING id INTO vendedor_extra_id;
    IF cliente_autorizada_id IS NULL OR cliente_outro_id IS NULL OR vendedor_id IS NULL THEN
        RAISE EXCEPTION 'As fixtures REL-12 exigem dois clientes QA e um vendedor ativo na empresa 1.';
    END IF;

    IF EXISTS (SELECT 1 FROM ordens_servico
               WHERE empresa_id IN (qa_empresa_id, qa_empresa_b_id) AND numero_os LIKE 'QA_VD12_%') THEN
        RAISE EXCEPTION 'Marcadores exclusivos das fixtures REL-12 já existem; nada foi sobrescrito.';
    END IF;
    IF EXISTS (SELECT 1 FROM ordens_servico
               WHERE empresa_id = qa_empresa_id AND tipo_os = 'VENDA_PRODUTO'
                 AND cliente_id IN (cliente_autorizada_id, cliente_outro_id)) THEN
        RAISE EXCEPTION 'Os clientes QA já possuem vendas diretas; escolha dados isolados para não contaminar a evidência.';
    END IF;
    IF EXISTS (SELECT 1 FROM ordens_servico
               WHERE empresa_id = qa_empresa_b_id AND tipo_os = 'VENDA_PRODUTO'
                 AND cliente_id = cliente_b_id) THEN
        RAISE EXCEPTION 'O cliente QA da empresa 02 já possui venda direta; escolha dados isolados para não contaminar a evidência.';
    END IF;
    IF EXISTS (SELECT 1 FROM ordens_servico
               WHERE empresa_id = qa_empresa_id AND numero_os LIKE 'QA_VD12_P%') THEN
        RAISE EXCEPTION 'Massa de desempenho REL-12 já existe; nada foi sobrescrito.';
    END IF;

    FOR teste IN
        SELECT * FROM (VALUES
            ('QA_VD12_ABERTA', cliente_autorizada_id, 'ABERTA', current_date - 3, NULL::date, 20.00::numeric, 2.00::numeric, 10.00::numeric),
            ('QA_VD12_AUTORIZADA', cliente_autorizada_id, 'AUTORIZADA', current_date - 2, current_date - 1, 100.00::numeric, 2.00::numeric, 50.00::numeric),
            ('QA_VD12_CANCELADA', cliente_autorizada_id, 'CANCELADA', current_date - 2, current_date - 1, 50.00::numeric, 2.00::numeric, 25.00::numeric)
        ) AS dados(numero, cliente, situacao, data_criacao, data_autorizacao, valor, quantidade, valor_unitario)
    LOOP
        INSERT INTO ordens_servico (
            empresa_id, numero_os, cliente_id, tipo_os, situacao_venda, consultor_responsavel_id,
            data_cadastro, data_abertura, data_aprovacao_cliente, aprovado_cliente, valor_total, criado_por
        ) VALUES (
            qa_empresa_id, teste.numero, teste.cliente, 'VENDA_PRODUTO', teste.situacao, vendedor_id,
            teste.data_criacao + TIME '10:00', teste.data_criacao + TIME '10:00',
            CASE WHEN teste.data_autorizacao IS NULL THEN NULL ELSE teste.data_autorizacao + TIME '11:00' END,
            teste.situacao <> 'ABERTA', teste.valor, qa_usuario_id
        ) RETURNING id INTO ordem_id;

        INSERT INTO itens_os_produtos (
            ordem_servico_id, empresa_id, descricao, quantidade, valor_unitario,
            valor_total, valor_final, aprovado_cliente, criado_por
        ) VALUES (
            ordem_id, qa_empresa_id, 'Produto de teste REL-12 ' || teste.situacao,
            teste.quantidade, teste.valor_unitario, teste.valor, teste.valor, TRUE, qa_usuario_id
        );
    END LOOP;

    INSERT INTO ordens_servico (
        empresa_id, numero_os, cliente_id, tipo_os, situacao_venda, consultor_responsavel_id,
        data_cadastro, data_abertura, aprovado_cliente, valor_total, criado_por
    ) VALUES (
        qa_empresa_id, 'QA_VD12_VENDEDOR_B', cliente_outro_id, 'VENDA_PRODUTO', 'ABERTA', vendedor_extra_id,
        current_date - 2 + TIME '10:00', current_date - 2 + TIME '10:00', FALSE, 250.00, qa_usuario_id
    ) RETURNING id INTO ordem_id;

    INSERT INTO itens_os_produtos (
        ordem_servico_id, empresa_id, descricao, quantidade, valor_unitario,
        valor_total, valor_final, aprovado_cliente, criado_por
    ) VALUES (
        ordem_id, qa_empresa_id, 'Produto de teste REL-12 Vendedor 02',
        2.00, 125.00, 250.00, 250.00, TRUE, qa_usuario_id
    );

    INSERT INTO ordens_servico (
        empresa_id, numero_os, cliente_id, tipo_os, situacao_venda, consultor_responsavel_id,
        data_cadastro, data_abertura, aprovado_cliente, valor_total, criado_por
    ) VALUES (
        qa_empresa_b_id, 'QA_VD12_EMPRESA_B', cliente_b_id, 'VENDA_PRODUTO', 'ABERTA', vendedor_b_id,
        current_date - 2 + TIME '10:00', current_date - 2 + TIME '10:00', FALSE, 900.00, qa_usuario_b_id
    ) RETURNING id INTO ordem_id;

    INSERT INTO itens_os_produtos (
        ordem_servico_id, empresa_id, descricao, quantidade, valor_unitario,
        valor_total, valor_final, aprovado_cliente, criado_por
    ) VALUES (
        ordem_id, qa_empresa_b_id, 'Produto de teste REL-12 Empresa B',
        2.00, 450.00, 900.00, 900.00, TRUE, qa_usuario_b_id
    );

    INSERT INTO ordens_servico (
        empresa_id, numero_os, cliente_id, tipo_os, situacao_venda, consultor_responsavel_id,
        data_cadastro, data_abertura, aprovado_cliente, valor_total, criado_por
    )
    SELECT qa_empresa_id, 'QA_VD12_P50_' || serie, cliente_autorizada_id,
           'VENDA_PRODUTO', 'AUTORIZADA', vendedor_extra_id,
           current_date - (30 + serie % 120) + TIME '10:00',
           current_date - (30 + serie % 120) + TIME '10:00',
           TRUE, 10.00, qa_usuario_id
      FROM generate_series(1, 50) AS serie;

    INSERT INTO ordens_servico (
        empresa_id, numero_os, cliente_id, tipo_os, situacao_venda, consultor_responsavel_id,
        data_cadastro, data_abertura, aprovado_cliente, valor_total, criado_por
    )
    SELECT qa_empresa_id, 'QA_VD12_P500_' || serie, cliente_autorizada_id,
           'VENDA_PRODUTO', 'CANCELADA', vendedor_extra_id,
           current_date - (30 + serie % 300) + TIME '10:00',
           current_date - (30 + serie % 300) + TIME '10:00',
           FALSE, 10.00, qa_usuario_id
      FROM generate_series(1, 500) AS serie;

    INSERT INTO itens_os_produtos (
        ordem_servico_id, empresa_id, descricao, quantidade, valor_unitario,
        valor_total, valor_final, aprovado_cliente, criado_por
    )
    SELECT os.id, os.empresa_id, 'Produto de teste REL-12 desempenho',
           1.00, 10.00, 10.00, 10.00, TRUE, qa_usuario_id
      FROM ordens_servico os
     WHERE os.empresa_id = qa_empresa_id AND os.numero_os LIKE 'QA_VD12_P%';
END $$;

COMMIT;
