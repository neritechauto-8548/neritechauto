begin;

do $$
begin
  if exists (select 1 from departamentos_contabio where codigo like 'QA25_%') then
    raise exception 'Marcadores QA25 preexistentes; fixture não será duplicada.';
  end if;
  if (select count(*) from empresa where id in (1, 2)) <> 2 then
    raise exception 'Empresas QA 1 e 2 não estão disponíveis.';
  end if;
end $$;

insert into departamentos_contabio (empresa_id, descricao, codigo, ativo, ordem)
values
  (1, 'QA25 Área Alfa', 'QA25_ALPHA', true, 990),
  (1, 'QA25 Área Beta', 'QA25_BETA', false, 991),
  (1, 'QA25 Área sem subárea', 'QA25_SEM_SUBAREA', true, 992),
  (1, '=1+1 QA25 Área fórmula', 'QA25_FORMULA', true, 993),
  (2, 'QA25 Área Empresa B', 'QA25_EMPRESA_B', true, 994);

insert into subareas_oficina (empresa_id, area_id, descricao, ativo)
select dados.empresa_id, area.id, dados.descricao, dados.ativo
from (values
  (1, 'QA25_ALPHA', 'QA25 Subárea Alfa ativa', true),
  (1, 'QA25_ALPHA', 'QA25 Subárea Alfa inativa', false),
  (1, 'QA25_BETA', 'QA25 Subárea Beta ativa', true),
  (1, 'QA25_FORMULA', '+1 QA25 Subárea fórmula', false),
  (2, 'QA25_EMPRESA_B', 'QA25 Subárea Empresa B', true)
) as dados(empresa_id, codigo_area, descricao, ativo)
join departamentos_contabio area on area.empresa_id = dados.empresa_id and area.codigo = dados.codigo_area;

commit;
