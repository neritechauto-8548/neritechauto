begin;
delete from ordens_servico where numero_os like 'QA20_A_%' or numero_os like 'QA20_B_%';
delete from status_os where codigo like 'QA20_A_%' or codigo like 'QA20_B_%';
commit;
