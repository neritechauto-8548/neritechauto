\set ON_ERROR_STOP on
begin;
do $$
declare
    qa1_user bigint;
    qa2_user bigint;
    cliente_ativo bigint;
    cliente_inativo bigint;
    cliente_formula bigint;
    cliente_b bigint;
    marca_a bigint;
    marca_b bigint;
    modelo_a bigint;
    modelo_b bigint;
    veiculo_sem_os bigint;
    veiculo_entrada_antiga bigint;
    veiculo_entrada_periodo bigint;
    veiculo_tipo_diferente bigint;
    veiculo_inativo bigint;
    veiculo_formula bigint;
    veiculo_aberto bigint;
    veiculo_autorizado bigint;
    veiculo_data_fallback bigint;
    veiculo_b bigint;
    veiculo_b_sem_os bigint;
    status_fechado bigint;
    status_aberto bigint;
    status_b bigint;
begin
    if current_database() <> 'nerisys' or current_schema() <> 'public' then
        raise exception 'Fixture REL-18 restrita ao banco DEV nerisys/public.';
    end if;
    if exists (select 1 from cliente where nome_completo like 'QA18\_%' escape '\')
       or exists (select 1 from cliente where nome_completo = '=QA18_FORMULA_CLIENTE')
       or exists (select 1 from marcas_veiculos where nome like 'QA18\_%' escape '\')
       or exists (select 1 from modelos_veiculos where nome like 'QA18\_%' escape '\')
       or exists (select 1 from veiculos where placa like 'Q18%')
       or exists (select 1 from ordens_servico where numero_os like 'Q18OS\_%' escape '\')
       or exists (select 1 from status_os where codigo like 'QA18_OS_%') then
        raise exception 'Marcadores REL-18 residuais encontrados; nenhum registro foi sobrescrito.';
    end if;

    select id into qa1_user from usuarios where lower(email) = 'qa.admin@neritech.test' and empresa_id = 1 order by id limit 1;
    select id into qa2_user from usuarios where lower(email) = 'qa.admin02@neritech.test' and empresa_id = 2 order by id limit 1;
    if qa1_user is null or qa2_user is null then
        raise exception 'Usuários QA das empresas 1 e 2 precisam existir no DEV.';
    end if;

    insert into status_os (empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,criado_por)
    values
        (1,'QA 18 - Fechada','QA18_OS_FECHADA',true,false,true,qa1_user),
        (1,'QA 18 - Aberta','QA18_OS_ABERTA',false,false,true,qa1_user);

    select id into status_fechado from status_os where empresa_id = 1 and codigo = 'QA18_OS_FECHADA';
    select id into status_aberto from status_os where empresa_id = 1 and codigo = 'QA18_OS_ABERTA';
    insert into status_os (empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,criado_por)
    values (2,'QA 18 - Fechada QA2','QA18_OS_FECHADA_B',true,false,true,qa2_user)
    returning id into status_b;

    insert into cliente (empresa_id,tipo_cliente,nome_completo,status,criado_por)
    values (1,'PESSOA_FISICA','QA18_CLIENTE_ATIVO','ATIVO',qa1_user) returning id into cliente_ativo;
    insert into cliente (empresa_id,tipo_cliente,nome_completo,status,criado_por)
    values (1,'PESSOA_FISICA','QA18_CLIENTE_INATIVO','INATIVO',qa1_user) returning id into cliente_inativo;
    insert into cliente (empresa_id,tipo_cliente,nome_completo,status,criado_por)
    values (1,'PESSOA_FISICA','=QA18_FORMULA_CLIENTE','ATIVO',qa1_user) returning id into cliente_formula;
    insert into cliente (empresa_id,tipo_cliente,nome_completo,status,criado_por)
    values (2,'PESSOA_FISICA','QA18_CLIENTE_B','ATIVO',qa2_user) returning id into cliente_b;

    insert into marcas_veiculos (nome,data_cadastro,data_atualizacao,criado_por,atualizado_por,empresa_id)
    values ('QA18_MARCA_A',now(),now(),qa1_user,qa1_user,1) returning id into marca_a;
    insert into marcas_veiculos (nome,data_cadastro,data_atualizacao,criado_por,atualizado_por,empresa_id)
    values ('QA18_MARCA_B',now(),now(),qa2_user,qa2_user,2) returning id into marca_b;
    insert into modelos_veiculos (marca_id,nome,categoria,empresa_id,data_cadastro,criado_por,atualizado_por)
    values (marca_a,'QA18_MODELO_A','CARRO',1,now(),qa1_user,qa1_user) returning id into modelo_a;
    insert into modelos_veiculos (marca_id,nome,categoria,empresa_id,data_cadastro,criado_por,atualizado_por)
    values (marca_b,'QA18_MODELO_B','CARRO',2,now(),qa2_user,qa2_user) returning id into modelo_b;

    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_ativo,marca_a,modelo_a,'Q18A01','Azul',10000,'ATIVO',qa1_user) returning id into veiculo_sem_os;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_ativo,marca_a,modelo_a,'Q18A02','Preto',20000,'ATIVO',qa1_user) returning id into veiculo_entrada_antiga;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_ativo,marca_a,modelo_a,'Q18A03','Branco',30000,'ATIVO',qa1_user) returning id into veiculo_entrada_periodo;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_ativo,marca_a,modelo_a,'Q18A04','Cinza',40000,'ATIVO',qa1_user) returning id into veiculo_tipo_diferente;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_inativo,marca_a,modelo_a,'Q18A05','Verde',50000,'ATIVO',qa1_user) returning id into veiculo_inativo;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_formula,marca_a,modelo_a,'Q18A06','Vermelho',60000,'ATIVO',qa1_user) returning id into veiculo_formula;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_ativo,marca_a,modelo_a,'Q18A07','Amarelo',70000,'ATIVO',qa1_user) returning id into veiculo_aberto;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_ativo,marca_a,modelo_a,'Q18A08','Prata',80000,'ATIVO',qa1_user) returning id into veiculo_autorizado;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (1,cliente_ativo,marca_a,modelo_a,'Q18A09','Marrom',85000,'ATIVO',qa1_user) returning id into veiculo_data_fallback;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (2,cliente_b,marca_b,modelo_b,'Q18B01','Prata',90000,'ATIVO',qa2_user) returning id into veiculo_b;
    insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,cor_externa,quilometragem_atual,status,criado_por)
    values (2,cliente_b,marca_b,modelo_b,'Q18B02','Preto',95000,'ATIVO',qa2_user) returning id into veiculo_b_sem_os;

    -- data_cadastro is the audit timestamp; data_abertura is the established O.S. entry date.
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q18OS_OLD_ENTRY',cliente_ativo,veiculo_entrada_antiga,status_fechado,'REPARO',now(),current_date - 30 + time '09:30',false,100,qa1_user);
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q18OS_IN_PERIOD',cliente_ativo,veiculo_entrada_periodo,status_fechado,'REPARO',now(),current_date - 3 + time '09:30',false,200,qa1_user);
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q18OS_OTHER_TYPE',cliente_ativo,veiculo_tipo_diferente,status_fechado,'ORCAMENTO',now(),current_date - 3 + time '09:30',false,300,qa1_user);
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q18OS_OPEN',cliente_ativo,veiculo_aberto,status_aberto,'REPARO',now(),current_date - 3 + time '09:30',false,400,qa1_user);
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q18OS_AUTH',cliente_ativo,veiculo_autorizado,status_aberto,'REPARO',now(),current_date - 3 + time '09:30',true,500,qa1_user);
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (1,'Q18OS_DATE_FALLBACK',cliente_ativo,veiculo_data_fallback,status_fechado,'REPARO',current_date - 3 + time '09:30',null,false,550,qa1_user);
    insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,data_cadastro,data_abertura,
                                aprovado_cliente,valor_total,criado_por)
    values (2,'Q18OS_TENANT_B',cliente_b,veiculo_b,status_b,'REPARO',now(),current_date - 3 + time '09:30',false,600,qa2_user);
end $$;
commit;
