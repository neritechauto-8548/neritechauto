begin;
delete from seguradoras where razao_social like 'QA26_RAZAO_%' or razao_social like 'REL26PERF_RAZAO_%';
commit;
