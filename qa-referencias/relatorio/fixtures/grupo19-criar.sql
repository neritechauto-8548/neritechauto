\set ON_ERROR_STOP on
begin;
do $$
declare
    qa1_user bigint;
    qa2_user bigint;
    area_a bigint;
    area_b bigint;
    area_cargo bigint;
    area_empresa_b bigint;
    cargo_a bigint;
    cargo_b bigint;
    cargo_empresa_b bigint;
begin
    if current_database() <> 'nerisys' or current_schema() <> 'public' then
        raise exception 'Fixture REL-19 restrita ao PostgreSQL DEV nerisys/public.';
    end if;
    if exists (select 1 from funcionarios where matricula like 'Q19\_%' escape '\')
       or exists (select 1 from cargos where nome in ('QA19 Cargo A', 'QA19 Cargo B', 'QA19 Cargo B2', 'QA19_Cargo_A', 'QA19_Cargo_B', 'QA19_Cargo_B2'))
       or exists (select 1 from departamentos_contabio where codigo like 'QA19\_%' escape '\') then
        raise exception 'Marcadores REL-19 residuais encontrados; nenhum registro foi sobrescrito.';
    end if;

    select id into qa1_user from usuarios where lower(email) = 'qa.admin@neritech.test' and empresa_id = 1 order by id limit 1;
    select id into qa2_user from usuarios where lower(email) = 'qa.admin02@neritech.test' and empresa_id = 2 order by id limit 1;
    if qa1_user is null or qa2_user is null then
        raise exception 'Usuários QA das empresas 1 e 2 precisam existir no DEV.';
    end if;

    insert into departamentos_contabio (empresa_id, descricao, codigo, ativo, criado_por)
    values (1, 'QA19 Área do funcionário A', 'QA19_AREA_A', true, qa1_user)
    returning id into area_a;
    insert into departamentos_contabio (empresa_id, descricao, codigo, ativo, criado_por)
    values (1, 'QA19 Área do funcionário B', 'QA19_AREA_B', true, qa1_user)
    returning id into area_b;
    insert into departamentos_contabio (empresa_id, descricao, codigo, ativo, criado_por)
    values (1, 'QA19 Área vinculada ao cargo', 'QA19_AREA_CARGO', true, qa1_user)
    returning id into area_cargo;
    insert into departamentos_contabio (empresa_id, descricao, codigo, ativo, criado_por)
    values (2, 'QA19 Área empresa B', 'QA19_AREA_B2', true, qa2_user)
    returning id into area_empresa_b;

    insert into cargos (empresa_id, nome, area_id, ativo, criado_por)
    values (1, 'QA19_Cargo_A', area_cargo, true, qa1_user)
    returning id into cargo_a;
    insert into cargos (empresa_id, nome, area_id, ativo, criado_por)
    values (1, 'QA19_Cargo_B', area_a, true, qa1_user)
    returning id into cargo_b;
    insert into cargos (empresa_id, nome, area_id, ativo, criado_por)
    values (2, 'QA19_Cargo_B2', area_empresa_b, true, qa2_user)
    returning id into cargo_empresa_b;

    insert into funcionarios (empresa_id, matricula, nome_completo, status, sexo, departamento_id, cargo_id,
                              salario_base, data_nascimento, data_admissao, estado, cidade, criado_por)
    values
        (1, 'Q19_A_DEZ', 'QA19_FUNCIONARIO_DEZEMBRO', 'ATIVO', 'F', area_a, cargo_a, 4200.00,
         date '1990-12-15', date '2020-01-10', 'SP', 'São Paulo', qa1_user),
        (1, 'Q19_A_JAN', 'QA19_FUNCIONARIO_JANEIRO', 'ATIVO', 'M', area_a, cargo_b, 4800.00,
         date '1985-01-15', date '2018-02-20', 'SP', 'São Paulo', qa1_user),
        (1, 'Q19_A_SEM_SALARIO', 'QA19_FUNCIONARIO_SEM_SALARIO', 'DEMITIDO', 'O', area_b, cargo_b, null,
         date '2000-01-02', date '2010-03-05', 'SP', 'Campinas', qa1_user),
        (1, 'Q19_A_FORMULA', '=1+1 QA19_FORMULA', 'INATIVO', 'F', area_b, cargo_a, 0,
         date '1990-06-05', date '2015-06-01', 'SP', 'Campinas', qa1_user),
        (1, 'Q19_A_AFASTADO', 'QA19_FUNCIONARIO_AFASTADO', 'AFASTADO', 'M', area_b, cargo_a, 7000.00,
         date '1982-03-15', date '2019-03-01', 'RJ', 'Rio de Janeiro', qa1_user),
        (1, 'Q19_A_APOSENTADO', 'QA19_FUNCIONARIO_APOSENTADO', 'APOSENTADO', 'O', area_b, cargo_b, 8000.00,
         date '1960-04-20', date '1980-04-01', 'PR', 'Curitiba', qa1_user),
        (2, 'Q19_B_UNICO', 'QA19_FUNCIONARIO_EMPRESA_B', 'ATIVO', 'M', area_empresa_b, cargo_empresa_b, 2100.00,
         date '1995-07-02', date '2022-07-01', 'PR', 'Curitiba', qa2_user);
end $$;
commit;
