begin;

do $$
begin
  if exists (
    select 1 from fin_comissoes_funcionarios where left(observacoes, 5) = 'QA22_'
  ) then
    raise exception 'Marcadores QA22 preexistentes; fixture não será duplicada.';
  end if;
  if not exists (select 1 from funcionarios where empresa_id = 1 and status = 'ATIVO')
     or not exists (select 1 from funcionarios where empresa_id = 2 and status = 'ATIVO')
     or not exists (
       select 1 from ordens_servico os
       where os.empresa_id = 1 and os.veiculo_id is not null and os.cliente_id is not null
         and not exists (select 1 from fin_comissoes_funcionarios cf where cf.ordem_servico_id = os.id)
     ) then
    raise exception 'Pré-requisitos DEV QA para as empresas 1 e 2 não estão disponíveis.';
  end if;
end $$;

insert into fin_comissoes_funcionarios (
  empresa_id, funcionario_id, ordem_servico_id, tipo_comissao, base_calculo,
  percentual_comissao, valor_comissao, data_competencia, paga, data_pagamento,
  valor_pago, desconto_aplicado, observacoes
)
values
  (1, (select min(id) from funcionarios where empresa_id = 1 and status = 'ATIVO'),
   (select min(os.id) from ordens_servico os where os.empresa_id = 1 and os.veiculo_id is not null and os.cliente_id is not null and not exists (select 1 from fin_comissoes_funcionarios cf where cf.ordem_servico_id = os.id)), '=1+1 QA22_FORMULA',
   1000.00, 10.00, 75.00, '2026-04-10', true, '2026-04-10', 72.00, 2.50, 'QA22_PAGO_PRINCIPAL'),
  (1, (select min(id) from funcionarios where empresa_id = 1 and status = 'ATIVO'),
   (select min(os.id) from ordens_servico os where os.empresa_id = 1 and os.veiculo_id is not null and os.cliente_id is not null and not exists (select 1 from fin_comissoes_funcionarios cf where cf.ordem_servico_id = os.id)), 'QA22_COMISSAO',
   500.00, 5.00, 22.50, '2026-04-11', true, '2026-04-11', 20.50, 2.00, 'QA22_PAGO_SEGUNDO'),
  (1, (select min(id) from funcionarios where empresa_id = 1 and status = 'ATIVO'),
   (select min(os.id) from ordens_servico os where os.empresa_id = 1 and os.veiculo_id is not null and os.cliente_id is not null and not exists (select 1 from fin_comissoes_funcionarios cf where cf.ordem_servico_id = os.id)), 'QA22_COMISSAO',
   100.00, 5.00, 5.00, '2026-04-12', false, null, null, 0, 'QA22_NAO_PAGO'),
  (1, (select min(id) from funcionarios where empresa_id = 1 and status = 'ATIVO'),
   (select min(os.id) from ordens_servico os where os.empresa_id = 1 and os.veiculo_id is not null and os.cliente_id is not null and not exists (select 1 from fin_comissoes_funcionarios cf where cf.ordem_servico_id = os.id)), 'QA22_COMISSAO',
   200.00, 5.00, 10.00, '2026-05-01', true, '2026-05-01', 10.00, 0, 'QA22_FORA_PERIODO'),
  (2, (select min(id) from funcionarios where empresa_id = 2 and status = 'ATIVO'),
   null, 'QA22_COMISSAO',
   600.00, 10.00, 60.00, '2026-04-10', true, '2026-04-10', 55.00, 5.00, 'QA22_EMPRESA_B');

insert into fin_comissoes_funcionarios (
  empresa_id, funcionario_id, ordem_servico_id, tipo_comissao, base_calculo,
  percentual_comissao, valor_comissao, data_competencia, paga, data_pagamento,
  valor_pago, desconto_aplicado, observacoes
)
select
  1,
  (select min(id) from funcionarios where empresa_id = 1 and status = 'ATIVO'),
  (select min(os.id) from ordens_servico os where os.empresa_id = 1 and os.veiculo_id is not null and os.cliente_id is not null and not exists (select 1 from fin_comissoes_funcionarios cf where cf.ordem_servico_id = os.id)),
  'QA22_VOLUME', 1.00, 10.00, 0.10, '2099-01-15', true, '2099-01-15',
  0.10, 0, 'QA22_VOLUME_' || serie
from generate_series(1, 20001) as serie;

commit;
