begin;
delete from subareas_oficina
where empresa_id in (1, 2)
  and area_id in (select id from departamentos_contabio where codigo like 'QA25_%');
delete from departamentos_contabio where codigo like 'QA25_%';
commit;
