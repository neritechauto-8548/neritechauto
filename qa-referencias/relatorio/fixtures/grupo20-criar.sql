begin;

insert into status_os (empresa_id, nome, descricao, codigo, finaliza_os, cancela_os, ativo)
values
  (1, 'QA20 Aberta', 'Fixture descartável relatório comissão', 'QA20_A_ABERTA', false, false, true),
  (1, 'QA20 Autorizada', 'Fixture descartável relatório comissão', 'QA20_A_AUTORIZADA', false, false, true),
  (1, 'QA20 Fechada', 'Fixture descartável relatório comissão', 'QA20_A_FECHADA', true, false, true),
  (1, 'QA20 Cancelada', 'Fixture descartável relatório comissão', 'QA20_A_CANCELADA', true, true, true),
  (2, 'QA20 Fechada B', 'Fixture descartável relatório comissão', 'QA20_B_FECHADA', true, false, true);

insert into ordens_servico (
  empresa_id, numero_os, cliente_id, veiculo_id, status_id, tipo_os,
  mecanico_responsavel_id, data_abertura, data_fim_execucao, data_aprovacao_cliente,
  aprovado_cliente, valor_total, data_cadastro
)
values
  (1, 'QA20_A_ABERTA', (select min(id) from cliente where empresa_id=1), (select min(id) from veiculos where empresa_id=1),
    (select id from status_os where empresa_id=1 and codigo='QA20_A_ABERTA'), 'ORCAMENTO',
    1, current_date - interval '2 days', null, null, false, 55, current_date - interval '2 days'),
  (1, 'QA20_A_AUTORIZADA', (select min(id) from cliente where empresa_id=1), (select min(id) from veiculos where empresa_id=1),
    (select id from status_os where empresa_id=1 and codigo='QA20_A_AUTORIZADA'), 'GARANTIA',
    1, current_date - interval '2 days', null, current_date - interval '1 day', true, 200, current_date - interval '2 days'),
  (1, 'QA20_A_FECHADA', (select min(id) from cliente where empresa_id=1), (select min(id) from veiculos where empresa_id=1),
    (select id from status_os where empresa_id=1 and codigo='QA20_A_FECHADA'), 'ORCAMENTO',
    1, current_date - interval '2 days', current_date, current_date - interval '1 day', true, 250, current_date - interval '2 days'),
  (1, 'QA20_A_CANCELADA', (select min(id) from cliente where empresa_id=1), (select min(id) from veiculos where empresa_id=1),
    (select id from status_os where empresa_id=1 and codigo='QA20_A_CANCELADA'), 'ORCAMENTO',
    1, current_date - interval '2 days', current_date, current_date - interval '1 day', true, 400, current_date - interval '2 days'),
  (2, 'QA20_B_FECHADA', null, null,
    (select id from status_os where empresa_id=2 and codigo='QA20_B_FECHADA'), 'ORCAMENTO',
    2, current_date - interval '2 days', current_date, current_date - interval '1 day', true, 999, current_date - interval '2 days');

insert into itens_os_servicos (
  ordem_servico_id, descricao, quantidade, valor_unitario, valor_total, valor_final,
  mecanico_executor_id, comissao_percentual, comissao_valor, ordem_execucao, empresa_id
)
values
  ((select id from ordens_servico where empresa_id=1 and numero_os='QA20_A_ABERTA'), 'QA20_SERVICO_ABERTO', 1, 50, 50, 50, 1, 10, 5, 1, 1),
  ((select id from ordens_servico where empresa_id=1 and numero_os='QA20_A_AUTORIZADA'), 'QA20_SERVICO_AUTORIZADO', 1, 200, 200, 200, 1, 10, 20, 1, 1),
  ((select id from ordens_servico where empresa_id=1 and numero_os='QA20_A_FECHADA'), '=1+1 QA20_FORMULA', 1, 100, 100, 100, 1, 12, 12, 1, 1),
  ((select id from ordens_servico where empresa_id=1 and numero_os='QA20_A_FECHADA'), 'QA20_SEGUNDO_SERVICO', 2, 75, 150, 150, 1, 12, 18, 2, 1),
  ((select id from ordens_servico where empresa_id=1 and numero_os='QA20_A_CANCELADA'), 'QA20_SERVICO_CANCELADO', 1, 400, 400, 400, 1, 20, 80, 1, 1),
  ((select id from ordens_servico where empresa_id=2 and numero_os='QA20_B_FECHADA'), 'QA20_SERVICO_EMPRESA_B', 1, 999, 999, 999, 2, 10, 99.90, 1, 2);

commit;
