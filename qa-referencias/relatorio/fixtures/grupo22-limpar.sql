begin;
delete from fin_comissoes_funcionarios
where left(observacoes, 5) = 'QA22_';
commit;
