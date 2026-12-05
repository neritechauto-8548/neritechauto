\set ON_ERROR_STOP on
begin;
do $$
begin
    if current_database() <> 'nerisys' or current_schema() <> 'public' then
        raise exception 'Limpeza REL-17 restrita ao banco DEV nerisys/public.';
    end if;
end $$;

delete from itens_os_servicos
 where ordem_servico_id in (select id from ordens_servico where numero_os like 'Q17OS\_%' escape '\');
delete from itens_os_produtos
 where ordem_servico_id in (select id from ordens_servico where numero_os like 'Q17OS\_%' escape '\');
delete from ordens_servico where numero_os like 'Q17OS\_%' escape '\';
delete from veiculos where placa in ('Q17QA01', 'Q17QB01');
delete from cliente where nome_completo in ('QA17_CLIENTE_A', 'QA17_CLIENTE_B');
delete from funcionarios where matricula = 'QA17_PRODUTIVO_A';
delete from modelos_veiculos where nome in ('QA17_MODELO_A', 'QA17_MODELO_B');
delete from marcas_veiculos where nome in ('QA17_MARCA_A', 'QA17_MARCA_B');
delete from status_os where codigo in ('QA17_OS_FINAL', 'QA17_OS_ABERTA', 'QA17_OS_CANCELADA', 'QA17_OS_ABERTA_B');

do $$
begin
    if exists (select 1 from cliente where nome_completo like 'QA17\_%' escape '\')
       or exists (select 1 from marcas_veiculos where nome like 'QA17\_%' escape '\')
       or exists (select 1 from modelos_veiculos where nome like 'QA17\_%' escape '\')
       or exists (select 1 from veiculos where placa like 'Q17Q%')
       or exists (select 1 from funcionarios where matricula = 'QA17_PRODUTIVO_A')
       or exists (select 1 from ordens_servico where numero_os like 'Q17OS\_%' escape '\')
       or exists (select 1 from status_os where codigo like 'QA17_OS_%')
       or exists (select 1 from itens_os_servicos where descricao like 'QA17\_%' escape '\')
       or exists (select 1 from itens_os_produtos where descricao like 'QA17\_%' escape '\') then
        raise exception 'A limpeza REL-17 deixou registros QA residuais.';
    end if;
end $$;
commit;
