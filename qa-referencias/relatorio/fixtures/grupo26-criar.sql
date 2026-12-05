begin;

do $$
begin
  if exists (select 1 from seguradoras where razao_social like 'QA26_RAZAO_%' or razao_social like 'REL26PERF_RAZAO_%') then
    raise exception 'Marcadores QA26 preexistentes; fixture não será duplicada.';
  end if;
  if (select count(*) from empresa where id in (1, 2)) <> 2 then
    raise exception 'Empresas QA 1 e 2 não estão disponíveis.';
  end if;
end $$;

insert into seguradoras (empresa_id, nome_fantasia, razao_social, ativo, retencao_iss, estado, cidade)
values
  (1, 'QA26 Seguradora Alfa', 'QA26_RAZAO_ALFA', true, false, 'SP', 'São Paulo'),
  (1, 'QA26 Seguradora Beta', 'QA26_RAZAO_BETA', false, false, 'SP', 'Campinas'),
  (1, 'QA26 Seguradora Rio', 'QA26_RAZAO_RIO', true, false, 'RJ', 'Rio de Janeiro'),
  (1, 'QA26 Seguradora sem localidade', 'QA26_RAZAO_SEM_LOCALIDADE', true, false, null, null),
  (1, '=1+1 QA26 Seguradora fórmula', 'QA26_RAZAO_FORMULA', true, false, 'PR', 'Curitiba'),
  (2, 'QA26 Seguradora Empresa B', 'QA26_RAZAO_EMPRESA_B', true, false, 'SP', 'São Paulo');

insert into seguradoras (empresa_id, nome_fantasia, razao_social, ativo, retencao_iss)
select 1, 'REL26PERF-10-' || n, 'REL26PERF_RAZAO_10_' || n, true, false
from generate_series(1, 10) as gs(n);

insert into seguradoras (empresa_id, nome_fantasia, razao_social, ativo, retencao_iss)
select 1, 'REL26PERF-100-' || n, 'REL26PERF_RAZAO_100_' || n, true, false
from generate_series(1, 100) as gs(n);

insert into seguradoras (empresa_id, nome_fantasia, razao_social, ativo, retencao_iss)
select 1, 'REL26PERF-1000-' || n, 'REL26PERF_RAZAO_1000-' || n, true, false
from generate_series(1, 1000) as gs(n);

commit;
