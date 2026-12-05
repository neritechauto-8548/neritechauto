\set ON_ERROR_STOP on
begin;
do $$
begin
    if current_database() <> 'nerisys' or current_schema() <> 'public' then
        raise exception 'Limpeza REL-19 restrita ao PostgreSQL DEV nerisys/public.';
    end if;
end $$;

delete from funcionarios where matricula like 'Q19\_%' escape '\';
delete from cargos where nome in ('QA19 Cargo A', 'QA19 Cargo B', 'QA19 Cargo B2', 'QA19_Cargo_A', 'QA19_Cargo_B', 'QA19_Cargo_B2');
delete from departamentos_contabio where codigo like 'QA19\_%' escape '\';

do $$
begin
    if exists (select 1 from funcionarios where matricula like 'Q19\_%' escape '\')
       or exists (select 1 from cargos where nome in ('QA19 Cargo A', 'QA19 Cargo B', 'QA19 Cargo B2', 'QA19_Cargo_A', 'QA19_Cargo_B', 'QA19_Cargo_B2'))
       or exists (select 1 from departamentos_contabio where codigo like 'QA19\_%' escape '\') then
        raise exception 'A limpeza REL-19 deixou registros QA residuais.';
    end if;
end $$;
commit;
