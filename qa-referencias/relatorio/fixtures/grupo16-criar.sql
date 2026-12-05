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
    ano_a bigint;
    ano_b bigint;
begin
    if current_database() <> 'nerisys' or current_schema() <> 'public' then
        raise exception 'Fixture REL-16 restrita ao banco DEV nerisys/public.';
    end if;
    if exists (select 1 from cliente where nome_completo like 'QA16_%')
       or exists (select 1 from marcas_veiculos where nome like 'QA16_%' or nome = '=QA16_MARCA_A')
       or exists (select 1 from modelos_veiculos where nome like 'QA16_%')
       or exists (select 1 from veiculos where placa like 'Q16Q%') then
        raise exception 'Marcadores REL-16 residuais encontrados; limpeza não é automática.';
    end if;

    select id into qa1_user from usuarios where lower(email) = 'qa.admin@neritech.test' and empresa_id = 1 order by id limit 1;
    select id into qa2_user from usuarios where lower(email) = 'qa.admin02@neritech.test' and empresa_id = 2 order by id limit 1;
    if qa1_user is null or qa2_user is null then
        raise exception 'Usuários QA das empresas 1 e 2 precisam existir no DEV.';
    end if;

    insert into cliente (empresa_id, tipo_cliente, nome_completo, status, criado_por)
    values (1, 'PESSOA_FISICA', '=QA16_CLIENTE_A', 'ATIVO', qa1_user) returning id into cliente_a;
    insert into cliente (empresa_id, tipo_cliente, nome_completo, status, criado_por)
    values (2, 'PESSOA_FISICA', 'QA16_CLIENTE_B', 'ATIVO', qa2_user) returning id into cliente_b;

    insert into marcas_veiculos (nome, data_cadastro, data_atualizacao, criado_por, atualizado_por, empresa_id)
    values ('=QA16_MARCA_A', now(), now(), qa1_user, qa1_user, 1) returning id into marca_a;
    insert into marcas_veiculos (nome, data_cadastro, data_atualizacao, criado_por, atualizado_por, empresa_id)
    values ('QA16_MARCA_B', now(), now(), qa2_user, qa2_user, 2) returning id into marca_b;
    insert into modelos_veiculos (marca_id, nome, categoria, empresa_id, data_cadastro, criado_por, atualizado_por)
    values (marca_a, 'QA16_MODELO_A', 'CARRO', 1, now(), qa1_user, qa1_user) returning id into modelo_a;
    insert into modelos_veiculos (marca_id, nome, categoria, empresa_id, data_cadastro, criado_por, atualizado_por)
    values (marca_b, 'QA16_MODELO_B', 'CARRO', 2, now(), qa2_user, qa2_user) returning id into modelo_b;
    insert into anos_modelo (modelo_id, ano_fabricacao, ano_modelo, data_cadastro, criado_por, atualizado_por, empresa_id)
    values (modelo_a, 2021, 2022, now(), qa1_user, qa1_user, 1) returning id into ano_a;
    insert into anos_modelo (modelo_id, ano_fabricacao, ano_modelo, data_cadastro, criado_por, atualizado_por, empresa_id)
    values (modelo_b, 2023, 2024, now(), qa2_user, qa2_user, 2) returning id into ano_b;

    insert into veiculos (empresa_id, cliente_id, marca_id, modelo_id, ano_modelo_id, placa, renavam,
                          chassi, cor_externa, quilometragem_atual, status, criado_por,
                          ano_fabricacao_informado, ano_modelo_informado)
    values (1, cliente_a, marca_a, modelo_a, ano_a, 'Q16QA01', 'Q16RENAV1', 'QA16CHASSIA',
            'Azul', 12345, 'ATIVO', qa1_user, 2019, 2020);
    insert into veiculos (empresa_id, cliente_id, placa, cor_externa, quilometragem_atual, status,
                          criado_por, ano_fabricacao_informado, ano_modelo_informado)
    values (1, cliente_a, 'Q16QA02', 'Prata', 0, 'INATIVO', qa1_user, 2018, 2019);
    insert into veiculos (empresa_id, cliente_id, marca_id, modelo_id, ano_modelo_id, placa, renavam,
                          chassi, cor_externa, quilometragem_atual, status, criado_por,
                          ano_fabricacao_informado, ano_modelo_informado)
    values (2, cliente_b, marca_b, modelo_b, ano_b, 'Q16QB01', 'Q16RENAV2', 'QA16CHASSIB',
            'Vermelho', 4567, 'ATIVO', qa2_user, 2023, 2024);
end $$;
commit;
