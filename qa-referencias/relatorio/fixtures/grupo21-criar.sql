begin;

do $$
declare
  cliente_a bigint;
  funcionario_a bigint;
  os_a bigint;
begin
  if exists (select 1 from fin_tipos_documento where sigla like 'QA21%')
     or exists (select 1 from fin_faturas where numero_fatura like 'QA21_%')
     or exists (select 1 from fin_contas_receber where numero_titulo like 'QA21_%')
     or exists (select 1 from fin_comissoes_funcionarios where observacoes like 'QA21_%') then
    raise exception 'Marcadores QA21 preexistentes; fixture não será duplicada.';
  end if;
  select min(id) into cliente_a from cliente where empresa_id=1;
  select min(id) into funcionario_a from funcionarios where empresa_id=1 and status='ATIVO';
  select min(id) into os_a from ordens_servico where empresa_id=1;
  if cliente_a is null or funcionario_a is null or os_a is null then
    raise exception 'Pré-requisitos DEV ausentes para fixture QA21 da empresa 1.';
  end if;
end $$;

insert into fin_tipos_documento (
  empresa_id, sigla, descricao, gera_financeiro, documento_fiscal, liquidar_a_vista,
  aplicar_taxa_fixa, incluir_conta_bancaria, incluir_plano_contas,
  bloquear_exclusao_compra, ativo, versao
)
values
  (1, 'QA21A', 'QA21 Documento A', true, false, false, false, false, false, false, true, 0),
  (1, 'QA21B', 'QA21 Documento B', true, false, false, false, false, false, false, true, 0);

insert into fin_faturas (
  empresa_id, numero_fatura, cliente_id, ordem_servico_id, tipo_fatura,
  data_emissao, data_vencimento, valor_total, valor_pendente, status
)
values
  (1, 'QA21_FATURA_ABERTO', (select min(id) from cliente where empresa_id=1), (select min(id) from ordens_servico where empresa_id=1), 'QA', '2026-01-10', '2026-01-20', 1000, 1000, 'ABERTA'),
  (1, 'QA21_FATURA_LIQUIDADO', (select min(id) from cliente where empresa_id=1), (select min(id) from ordens_servico where empresa_id=1), 'QA', '2026-02-10', '2026-02-20', 800, 0, 'PAGA'),
  (1, 'QA21_FATURA_MULTITITULO', (select min(id) from cliente where empresa_id=1), (select min(id) from ordens_servico where empresa_id=1), 'QA', '2026-03-10', '2026-03-31', 2000, 2000, 'ABERTA'),
  (1, 'QA21_FATURA_VOLUME', (select min(id) from cliente where empresa_id=1), (select min(id) from ordens_servico where empresa_id=1), 'QA', '2026-04-10', '2026-04-20', 20001, 20001, 'ABERTA');

insert into fin_contas_receber (
  empresa_id, numero_titulo, cliente_id, fatura_id, tipo_titulo,
  data_emissao, data_vencimento, valor_nominal, valor_pago, valor_pendente,
  status, descricao, tipo_favorecido, tipo_documento_id
)
values
  (1, 'QA21_TITULO_ABERTO', (select min(id) from cliente where empresa_id=1), (select id from fin_faturas where numero_fatura='QA21_FATURA_ABERTO'), 'FATURA', '2026-01-10', '2026-01-20', 1000, 0, 1000, 'ABERTO', 'QA21 fixture relatório', 'CLIENTE', (select id from fin_tipos_documento where empresa_id=1 and sigla='QA21A')),
  (1, 'QA21_TITULO_LIQUIDADO', (select min(id) from cliente where empresa_id=1), (select id from fin_faturas where numero_fatura='QA21_FATURA_LIQUIDADO'), 'FATURA', '2026-02-10', '2026-02-20', 800, 800, 0, 'PAGO', 'QA21 fixture relatório', 'CLIENTE', (select id from fin_tipos_documento where empresa_id=1 and sigla='QA21B')),
  (1, 'QA21_TITULO_MULTI_A', (select min(id) from cliente where empresa_id=1), (select id from fin_faturas where numero_fatura='QA21_FATURA_MULTITITULO'), 'FATURA', '2026-03-10', '2026-03-25', 1000, 0, 1000, 'ABERTO', 'QA21 fixture relatório', 'CLIENTE', (select id from fin_tipos_documento where empresa_id=1 and sigla='QA21A')),
  (1, 'QA21_TITULO_MULTI_B', (select min(id) from cliente where empresa_id=1), (select id from fin_faturas where numero_fatura='QA21_FATURA_MULTITITULO'), 'FATURA', '2026-03-12', '2026-03-31', 1000, 0, 1000, 'ABERTO', 'QA21 fixture relatório', 'CLIENTE', (select id from fin_tipos_documento where empresa_id=1 and sigla='QA21B')),
  (1, 'QA21_TITULO_VOLUME', (select min(id) from cliente where empresa_id=1), (select id from fin_faturas where numero_fatura='QA21_FATURA_VOLUME'), 'FATURA', '2026-04-10', '2026-04-20', 20001, 0, 20001, 'ABERTO', 'QA21 fixture relatório', 'CLIENTE', (select id from fin_tipos_documento where empresa_id=1 and sigla='QA21A'));

insert into fin_comissoes_funcionarios (
  empresa_id, funcionario_id, ordem_servico_id, fatura_id, tipo_comissao,
  base_calculo, percentual_comissao, valor_comissao, data_competencia,
  paga, data_pagamento, valor_pago, desconto_aplicado, observacoes
)
values
  (1, (select min(id) from funcionarios where empresa_id=1 and status='ATIVO'), null, (select id from fin_faturas where numero_fatura='QA21_FATURA_ABERTO'), '=1+1 QA21_FORMULA', 1000, 10, 100, '2026-01-10', false, null, null, 5, 'QA21_ABERTO'),
  (1, (select min(id) from funcionarios where empresa_id=1 and status='ATIVO'), null, (select id from fin_faturas where numero_fatura='QA21_FATURA_LIQUIDADO'), 'QA21_COMISSAO', 800, 10, 80, '2026-02-10', true, '2026-02-25', 75, 5, 'QA21_LIQUIDADO'),
  (1, (select min(id) from funcionarios where empresa_id=1 and status='ATIVO'), null, (select id from fin_faturas where numero_fatura='QA21_FATURA_MULTITITULO'), 'QA21_COMISSAO', 2000, 10, 200, '2026-03-10', false, null, null, 0, 'QA21_MULTITITULO');

insert into fin_comissoes_funcionarios (
  empresa_id, funcionario_id, ordem_servico_id, fatura_id, tipo_comissao,
  base_calculo, percentual_comissao, valor_comissao, data_competencia,
  paga, data_pagamento, valor_pago, desconto_aplicado, observacoes
)
select
  1, (select min(id) from funcionarios where empresa_id=1 and status='ATIVO'), null,
  (select id from fin_faturas where numero_fatura='QA21_FATURA_VOLUME'),
  'QA21_VOLUME', 1, 10, 0.10, '2026-04-10', false, null, null, 0,
  'QA21_VOLUME_' || serie
from generate_series(1, 20001) serie;

commit;
