BEGIN;

DO $$
DECLARE
    qa_usuario_id BIGINT;
    qa_empresa_id BIGINT;
    qa_cliente_id BIGINT;
    status_aberta_id BIGINT;
    status_fechada_id BIGINT;
    status_cancelada_id BIGINT;
    ordem_id BIGINT;
    fatura_id BIGINT;
    teste RECORD;
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'Fixtures REL-11 somente podem ser inseridas no PostgreSQL DEV nerisys.';
    END IF;

    SELECT id, empresa_id INTO qa_usuario_id, qa_empresa_id
      FROM usuarios WHERE email = 'qa.admin@neritech.test';
    IF qa_usuario_id IS NULL OR qa_empresa_id <> 1 THEN
        RAISE EXCEPTION 'Conta QA DEV esperada não encontrada na empresa 1.';
    END IF;

    SELECT id INTO qa_cliente_id FROM cliente WHERE empresa_id = qa_empresa_id ORDER BY id LIMIT 1;
    IF qa_cliente_id IS NULL THEN
        RAISE EXCEPTION 'É necessário existir cliente QA na empresa 1.';
    END IF;

    IF EXISTS (SELECT 1 FROM ordens_servico WHERE empresa_id = qa_empresa_id AND numero_os LIKE 'TESTE_MVP_OS11_%')
       OR EXISTS (SELECT 1 FROM fin_faturas WHERE empresa_id = qa_empresa_id AND numero_fatura LIKE 'TESTE_MVP_OS11_%')
       OR EXISTS (SELECT 1 FROM fin_contas_receber WHERE empresa_id = qa_empresa_id AND numero_titulo LIKE 'TESTE_MVP_OS11_%')
       OR EXISTS (SELECT 1 FROM status_os WHERE empresa_id = qa_empresa_id AND codigo IN ('QA_OS_ABERTO_11','QA_OS_FECHADO_11','QA_OS_CANCEL_11'))
       OR EXISTS (SELECT 1 FROM fin_nfe WHERE chave_nfe IN (SELECT lpad(('991100000' || i)::text,44,'0') FROM generate_series(1,8) i))
       OR EXISTS (SELECT 1 FROM fin_nfe WHERE numero_nfe BETWEEN 991100001 AND 991100008) THEN
        RAISE EXCEPTION 'Marcadores exclusivos das fixtures REL-11 já existem; nada foi sobrescrito.';
    END IF;

    INSERT INTO status_os (empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,criado_por)
    VALUES (qa_empresa_id,'QA 11 - Aberta','QA_OS_ABERTO_11',FALSE,FALSE,TRUE,qa_usuario_id)
    RETURNING id INTO status_aberta_id;
    INSERT INTO status_os (empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,criado_por)
    VALUES (qa_empresa_id,'QA 11 - Finalizada','QA_OS_FECHADO_11',TRUE,FALSE,TRUE,qa_usuario_id)
    RETURNING id INTO status_fechada_id;
    INSERT INTO status_os (empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,criado_por)
    VALUES (qa_empresa_id,'QA 11 - Cancelada','QA_OS_CANCEL_11',FALSE,TRUE,TRUE,qa_usuario_id)
    RETURNING id INTO status_cancelada_id;

    FOR teste IN
        SELECT * FROM (VALUES
            (1,'AUTORIZADA','55',FALSE,1234.56::numeric,TRUE),
            (2,'EM_PROCESSAMENTO','65',FALSE,65.43::numeric,FALSE),
            (3,'DENEGADA','55',FALSE,77.77::numeric,FALSE),
            (4,'REJEITADA','65',FALSE,88.88::numeric,FALSE),
            (5,'ERRO','55',FALSE,99.99::numeric,FALSE),
            (6,NULL,'55',FALSE,10.50::numeric,FALSE),
            (7,'CANCELADA','65',FALSE,11.11::numeric,FALSE),
            (8,'AUTORIZADA','55',TRUE,12.12::numeric,FALSE)
        ) AS dados(indice,status_sefaz,modelo_nf,cancelada,valor,com_financeiro)
    LOOP
        INSERT INTO ordens_servico (empresa_id,numero_os,cliente_id,status_id,tipo_os,
            data_abertura,data_entrega,data_aprovacao_cliente,data_fim_execucao,
            valor_total,aprovado_cliente,criado_por)
        VALUES (qa_empresa_id,'TESTE_MVP_OS11_NFE'||teste.indice,qa_cliente_id,status_fechada_id,'ORCAMENTO',
            TIMESTAMP '2026-12-03 08:00:00' + teste.indice * INTERVAL '1 minute',
            TIMESTAMP '2026-12-03 09:00:00',TIMESTAMP '2026-12-04 10:00:00',
            TIMESTAMP '2026-12-05 17:00:00',teste.valor,TRUE,qa_usuario_id)
        RETURNING id INTO ordem_id;

        INSERT INTO fin_faturas (empresa_id,numero_fatura,cliente_id,ordem_servico_id,tipo_fatura,
            data_emissao,data_vencimento,valor_servicos,valor_produtos,valor_descontos,valor_total,status,criado_por)
        VALUES (qa_empresa_id,'TESTE_MVP_OS11_FAT'||teste.indice,qa_cliente_id,ordem_id,'SERVICO',
            DATE '2026-12-04',DATE '2026-12-20',teste.valor,0,0,teste.valor,'ABERTA',qa_usuario_id)
        RETURNING id INTO fatura_id;

        INSERT INTO fin_nfe (empresa_id,fatura_id,numero_nfe,serie_nfe,chave_nfe,modelo_nf,
            data_emissao,status_sefaz,cancelada,valor_total_nf,criado_por)
        VALUES (qa_empresa_id,fatura_id,991100000+teste.indice,1,
            lpad(('991100000'||teste.indice)::text,44,'0'),teste.modelo_nf,
            TIMESTAMP '2026-12-04 12:00:00',teste.status_sefaz,teste.cancelada,teste.valor,qa_usuario_id);

        IF teste.com_financeiro THEN
            INSERT INTO fin_contas_receber (empresa_id,numero_titulo,cliente_id,fatura_id,tipo_titulo,
                data_emissao,data_vencimento,valor_nominal,descricao,tipo_favorecido,criado_por)
            VALUES (qa_empresa_id,'TESTE_MVP_OS11_TIT1',qa_cliente_id,fatura_id,'FATURA',
                DATE '2026-12-04',DATE '2026-12-20',teste.valor,
                'Fixture descartável REL-11 O.S. x Nota','CLIENTE',qa_usuario_id);
        END IF;
    END LOOP;

    INSERT INTO ordens_servico (empresa_id,numero_os,cliente_id,status_id,tipo_os,
        data_abertura,data_entrega,data_aprovacao_cliente,data_fim_execucao,valor_total,aprovado_cliente,criado_por)
    VALUES
        (qa_empresa_id,'TESTE_MVP_OS11_SEM',qa_cliente_id,status_fechada_id,'ORCAMENTO',
         TIMESTAMP '2026-12-03 08:30:00',TIMESTAMP '2026-12-03 09:00:00',TIMESTAMP '2026-12-04 10:00:00',TIMESTAMP '2026-12-05 17:00:00',20.00,TRUE,qa_usuario_id),
        (qa_empresa_id,'TESTE_MVP_OS11_ABR',qa_cliente_id,status_aberta_id,'ORCAMENTO',
         TIMESTAMP '2026-12-03 08:30:00',NULL,TIMESTAMP '2026-12-04 10:00:00',NULL,30.00,FALSE,qa_usuario_id),
        (qa_empresa_id,'TESTE_MVP_OS11_AUT',qa_cliente_id,status_aberta_id,'ORCAMENTO',
         TIMESTAMP '2026-12-03 08:30:00',NULL,TIMESTAMP '2026-12-04 10:00:00',NULL,40.00,TRUE,qa_usuario_id),
        (qa_empresa_id,'TESTE_MVP_OS11_CAN',qa_cliente_id,status_cancelada_id,'ORCAMENTO',
         TIMESTAMP '2026-12-03 08:30:00',NULL,TIMESTAMP '2026-12-04 10:00:00',NULL,50.00,TRUE,qa_usuario_id);
END $$;

COMMIT;
