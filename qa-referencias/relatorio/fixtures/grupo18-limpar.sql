\set ON_ERROR_STOP on
begin;
do $$
begin
    if current_database() <> 'nerisys' or current_schema() <> 'public' then
        raise exception 'Limpeza REL-18 restrita ao banco DEV nerisys/public.';
    end if;
end $$;

delete from ordens_servico where numero_os like 'Q18OS\_%' escape '\';
delete from veiculos where placa like 'Q18%';
delete from cliente where nome_completo like 'QA18\_%' escape '\' or nome_completo = '=QA18_FORMULA_CLIENTE';
delete from modelos_veiculos where nome like 'QA18\_%' escape '\';
delete from marcas_veiculos where nome like 'QA18\_%' escape '\';
delete from status_os where codigo like 'QA18_OS_%';

do $$
begin
    if exists (select 1 from cliente where nome_completo like 'QA18\_%' escape '\' or nome_completo = '=QA18_FORMULA_CLIENTE')
       or exists (select 1 from marcas_veiculos where nome like 'QA18\_%' escape '\')
       or exists (select 1 from modelos_veiculos where nome like 'QA18\_%' escape '\')
       or exists (select 1 from veiculos where placa like 'Q18%')
       or exists (select 1 from ordens_servico where numero_os like 'Q18OS\_%' escape '\')
       or exists (select 1 from status_os where codigo like 'QA18_OS_%') then
        raise exception 'A limpeza REL-18 deixou registros QA residuais.';
    end if;
end $$;
commit;
