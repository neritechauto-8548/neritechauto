\set ON_ERROR_STOP on
begin;
do $$
declare
    qa1_user bigint;
    qa2_user bigint;
    cliente_a bigint;
    cliente_b bigint;
    marca_a bigint;
    marca_b bigint;
    modelo_a bigint;
    modelo_b bigint;
    funcionario_a bigint;
    veiculo_a bigint;
    veiculo_b bigint;
    os_fechada bigint;
    os_autorizada bigint;
    os_aberta bigint;
    os_cancelada bigint;
    os_b bigint;
    status_final bigint;
    status_aberto bigint;
    status_cancelado bigint;
    status_b bigint;
begin
    if current_database() <> 'nerisys' or current_schema() <> 'public' then
        raise exception 'Fixture REL-17 restrita ao banco DEV nerisys/public.';
    end if;
    if exists (select 1 from cliente where nome_completo like 'QA17\_%' escape '\')
       or exists (select 1 from marcas_veiculos where nome like 'QA17\_%' escape '\')
       or exists (select 1 from modelos_veiculos where nome like 'QA17\_%' escape '\')
       or exists (select 1 from veiculos where placa like 'Q17Q%')
       or exists (select 1 from funcionarios where matricula = 'QA17_PRODUTIVO_A')
       or exists (select 1 from ordens_servico where numero_os like 'Q17OS\_%' escape '\')
       or exists (select 1 from status_os where codigo like 'QA17_OS_%') then
        raise exception 'Marcadores REL-17 residuais encontrados; nenhum registro foi sobrescrito.';
    end if;

    select id into qa1_user from usuarios where lower(email) = 'qa.admin@neritech.test' and empresa_id = 1 order by id limit 1;
    select id into qa2_user from usuarios where lower(email) = 'qa.admin02@neritech.test' and empresa_id = 2 order by id limit 1;
    if qa1_user is null or qa2_user is null then
        raise exception 'Usuários QA das empresas 1 e 2 precisam existir no DEV.';
    end if;

    insert into status_os (empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,criado_por)
    values
        (1,'QA 17 - Finalizada','QA17_OS_FINAL',true,false,true,qa1_user),
        (1,'QA 17 - Aberta','QA17_OS_ABERTA',false,false,true,qa1_user),
        (1,'QA 17 - Cancelada','QA17_OS_CANCELADA',false,true,true,qa1_user),
        (2,'QA 17 - Aberta B','QA17_OS_ABERTA_B',false,false,true,qa2_user);

    select id into status_final from status_os where codigo = 'QA17_OS_FINAL' and empresa_id = 1;
    select id into status_aberto from status_os where codigo = 'QA17_OS_ABERTA' and empresa_id = 1;
    select id into status_cancelado from status_os where codigo = 'QA17_OS_CANCELADA' and empresa_id = 1;
    select id into status_b from status_os where codigo = 'QA17_OS_ABERTA_B' and empresa_id = 2;

    insert into cliente (empresa_id,tipo_cliente,nome_completo,status,criado_por)
    values (1,'PESSOA_FISICA','QA17_CLIENTE_A','ATIVO',qa1_user) returning id into cliente_a;
    insert into cliente (empresa_id,tipo_cliente,nome_completo,status,criado_por)
    values (2,'PESSOA_FISICA','QA17_CLIENTE_B','ATIVO',qa2_user) returning id into cliente_b;

    insert into marcas_veiculos (nome,data_cadastro,data_atualizacao,criado_por,atualizado_por,empresa_id)
    values ('QA17_MARCA_A',now(),now(),qa1_user,qa1_user,1) returning id into marca_a;
    insert into marcas_veiculos (nome,data_cadastro,data_atualizacao,criado_por,atualizado_por,empresa_id)
    values ('QA17_MARCA_B',now(),now(),qa2_user,qa2_user,2) returning id into marca_b;
    insert into modelos_veiculos (marca_id,nome,categoria,empresa_id,data_cadastro,criado_por,atualizado_por)
    values (marca_a,'QA17_MODELO_A','CARRO',1,now(),qa1_user,qa1_user) returning id into modelo_a;
    insert into modelos_veiculos (marca_id,nome,categoria,empresa_id,data_cadastro,criado_por,atualizado_por)
    values (marca_b,'QA17_MODELO_B','CARRO',2,now(),qa2_user,qa2_user) returning id into modelo_b;

    insert into funcionarios (empresa_id,matricula,nome_completo,data_cadastro,criado_por)
    values (1,'QA17_PRODUTIVO_A','QA17_PRODUTIVO_A',now(),qa1_user) returning id into funcionario_a;

    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_a,marca_a,modelo_a,'Q17QA01','Azul',12345,'ATIVO',qa1_user) returning id into veiculo_a;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (2,cliente_b,marca_b,modelo_b,'Q17QB01','Prata',54321,'ATIVO',qa2_user) returning id into veiculo_b;

    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q17OS_CLOSE',cliente_a,veiculo_a,status_final,'REPARO',now(),current_date - 5 + time '10:00',false,150,qa1_user)
    returning id into os_fechada;
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q17OS_NO_ITEM',cliente_a,veiculo_a,status_final,'REPARO',now(),current_date - 4 + time '10:00',false,0,qa1_user);
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q17OS_AUTH',cliente_a,veiculo_a,status_aberto,'ORCAMENTO',now(),current_date - 2 + time '10:00',true,30,qa1_user)
    returning id into os_autorizada;
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q17OS_OPEN',cliente_a,veiculo_a,status_aberto,'REPARO',now(),current_date - 1 + time '10:00',false,20,qa1_user)
    returning id into os_aberta;
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q17OS_CANCEL',cliente_a,veiculo_a,status_cancelado,'REPARO',now(),current_date - 1 + time '11:00',true,20,qa1_user)
    returning id into os_cancelada;
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (2,'Q17OS_B',cliente_b,veiculo_b,status_b,'ORCAMENTO',now(),current_date - 3 + time '10:00',true,40,qa2_user)
    returning id into os_b;

    insert into itens_os_servicos (ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,desconto_valor,
                                   valor_final,comissao_valor,mecanico_executor_id,ordem_execucao,data_cadastro,empresa_id,criado_por)
    values (os_fechada,'QA17_SERVICO_COM_COMISSAO',1,100,100,5,95,20,funcionario_a,1,now(),1,qa1_user);
    insert into itens_os_produtos (ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,desconto_valor,
                                   valor_final,data_cadastro,empresa_id,criado_por)
    values (os_fechada,'QA17_PRODUTO_A',1,50,50,0,50,now(),1,qa1_user);
    insert into itens_os_servicos (ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,desconto_valor,
                                   valor_final,comissao_valor,ordem_execucao,data_cadastro,empresa_id,criado_por)
    values (os_autorizada,'QA17_SERVICO_AUTORIZADO',1,30,30,0,30,0,1,now(),1,qa1_user);
    insert into itens_os_servicos (ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,desconto_valor,
                                   valor_final,comissao_valor,ordem_execucao,data_cadastro,empresa_id,criado_por)
    values (os_aberta,'QA17_SERVICO_ABERTO',1,20,20,0,20,0,1,now(),1,qa1_user);
    insert into itens_os_servicos (ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,desconto_valor,
                                   valor_final,comissao_valor,ordem_execucao,data_cadastro,empresa_id,criado_por)
    values (os_cancelada,'QA17_SERVICO_CANCELADO',1,20,20,0,20,0,1,now(),1,qa1_user);
    insert into itens_os_produtos (ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,desconto_valor,
                                   valor_final,data_cadastro,empresa_id,criado_por)
    values (os_b,'QA17_PRODUTO_B',1,40,40,0,40,now(),2,qa2_user);
end $$;
commit;
