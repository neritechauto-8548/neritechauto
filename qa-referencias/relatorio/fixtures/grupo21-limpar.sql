begin;
delete from fin_comissoes_funcionarios where observacoes like 'QA21_%';
delete from fin_contas_receber where numero_titulo like 'QA21_%';
delete from fin_faturas where numero_fatura like 'QA21_%';
delete from fin_tipos_documento where sigla like 'QA21%';
commit;

do $$
begin
  if exists (select 1 from fin_comissoes_funcionarios where observacoes like 'QA21_%')
     or exists (select 1 from fin_contas_receber where numero_titulo like 'QA21_%')
     or exists (select 1 from fin_faturas where numero_fatura like 'QA21_%')
     or exists (select 1 from fin_tipos_documento where sigla like 'QA21%') then
    raise exception 'Resíduos QA21 encontrados após a limpeza.';
  end if;
end $$;
