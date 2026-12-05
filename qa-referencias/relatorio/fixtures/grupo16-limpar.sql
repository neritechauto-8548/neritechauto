\set ON_ERROR_STOP on
begin;
do $$
begin
    if current_database() <> 'nerisys' or current_schema() <> 'public' then
        raise exception 'Fixture REL-16 restrita ao banco DEV nerisys/public.';
    end if;
end $$;
delete from veiculos where placa in ('Q16QA01', 'Q16QA02', 'Q16QB01') and empresa_id in (1, 2);
delete from cliente where nome_completo in ('=QA16_CLIENTE_A', 'QA16_CLIENTE_B') and empresa_id in (1, 2);
delete from anos_modelo where modelo_id in (select id from modelos_veiculos where nome in ('QA16_MODELO_A', 'QA16_MODELO_B') and empresa_id in (1, 2));
delete from modelos_veiculos where nome in ('QA16_MODELO_A', 'QA16_MODELO_B') and empresa_id in (1, 2);
delete from marcas_veiculos where nome in ('=QA16_MARCA_A', 'QA16_MARCA_B') and empresa_id in (1, 2);
commit;
