begin;

do $$
begin
  if exists (select 1 from ordens_servico where numero_os like 'QA23_OS_%')
     or exists (select 1 from status_os where codigo like 'QA23_%')
     or exists (select 1 from funcionarios where matricula like 'QA23_%')
     or exists (select 1 from departamentos_contabio where codigo like 'QA23_%')
     or exists (select 1 from servicos where nome like 'QA23_%')
     or exists (select 1 from veiculos where placa like 'Q23HV%')
     or exists (select 1 from marcas_veiculos where nome like 'QA23_%') then
    raise exception 'Marcadores QA23 preexistentes; fixture não será duplicada.';
  end if;
  if not exists (select 1 from funcionarios where empresa_id = 1 and status = 'ATIVO')
     or not exists (select 1 from departamentos_contabio where empresa_id = 1 and ativo)
     or not exists (select 1 from servicos where empresa_id = 1)
     or not exists (select 1 from cliente where empresa_id = 1)
     or not exists (select 1 from usuarios where id = 1 and empresa_id = 1) then
    raise exception 'Pré-requisitos DEV QA da empresa 1 não estão disponíveis.';
  end if;
end $$;

insert into funcionarios (empresa_id, matricula, nome_completo, status)
select 1, 'QA23_DUPLICADO_' || lpad(serie::text, 2, '0'), '=1+1 QA23 Mecânicos', 'ATIVO'
from generate_series(1, 2) as serie;

insert into departamentos_contabio (empresa_id, descricao, codigo, ativo, ordem)
values (1, 'QA23 Área B', 'QA23_AREA_B', true, 999);

insert into servicos (empresa_id, nome, preco_base, custo, area_id)
select 1, 'QA23 Serviço Área B', 120, 30, id
from departamentos_contabio where empresa_id = 1 and codigo = 'QA23_AREA_B';

insert into status_os (empresa_id, nome, codigo, finaliza_os, cancela_os, exige_aprovacao, ativo)
values
  (1, 'QA23 Aberta', 'QA23_ABERTA', false, false, false, true),
  (1, 'QA23 Autorizada', 'QA23_AUTORIZADA', false, false, false, true),
  (1, 'QA23 Fechada', 'QA23_FECHADA', true, false, false, true),
  (1, 'QA23 Cancelada', 'QA23_CANCELADA', true, true, false, true);

insert into marcas_veiculos (nome, data_cadastro, data_atualizacao, criado_por, atualizado_por, empresa_id)
values ('QA23 Marca', current_timestamp, current_timestamp, 1, 1, 1);

insert into modelos_veiculos (marca_id, nome, categoria, empresa_id, data_cadastro)
select id, 'QA23 Modelo', 'AUTOMOVEL', 1, current_timestamp
from marcas_veiculos where empresa_id = 1 and nome = 'QA23 Marca';

insert into anos_modelo (modelo_id, ano_fabricacao, ano_modelo, empresa_id, data_cadastro)
select id, 2024, 2025, 1, current_timestamp
from modelos_veiculos where empresa_id = 1 and nome = 'QA23 Modelo';

insert into veiculos (empresa_id, cliente_id, placa, marca_id, modelo_id, ano_modelo_id)
select 1, c.id, 'Q23HV23', m.id, mo.id, am.id
from (select id from cliente where empresa_id = 1 order by id limit 1) c
cross join marcas_veiculos m
join modelos_veiculos mo on mo.marca_id = m.id and mo.empresa_id = 1
join anos_modelo am on am.modelo_id = mo.id and am.empresa_id = 1
where m.empresa_id = 1 and m.nome = 'QA23 Marca';

insert into ordens_servico (
  empresa_id, numero_os, veiculo_id, status_id, tipo_os, data_abertura,
  data_aprovacao_cliente, data_fim_execucao, data_entrega, aprovado_cliente, valor_total
)
select 1, 'QA23_OS_' || dados.chave, v.id, st.id, dados.tipo,
  timestamp '2026-04-03 09:00:00', timestamp '2026-04-10 09:00:00',
  timestamp '2026-04-15 09:00:00', timestamp '2026-04-20 09:00:00', dados.aprovado, 120
from (values
  ('ABERTA', 'QA23_ABERTA', 'MANUTENCAO', false),
  ('AUTORIZADA', 'QA23_AUTORIZADA', 'REPARO', true),
  ('FECHADA', 'QA23_FECHADA', 'REVISAO', true),
  ('CANCELADA', 'QA23_CANCELADA', 'GARANTIA', true)
) as dados(chave, codigo_status, tipo, aprovado)
join status_os st on st.empresa_id = 1 and st.codigo = dados.codigo_status
cross join lateral (select id from veiculos where empresa_id = 1 and placa = 'Q23HV23') v;

insert into itens_os_servicos (
  ordem_servico_id, servico_id, descricao, quantidade, valor_unitario, valor_total, desconto_percentual,
  desconto_valor, valor_final, mecanico_executor_id, tempo_execucao_previsto, tempo_execucao_real, empresa_id
)
select os.id,
  case when os.numero_os in ('QA23_OS_AUTORIZADA', 'QA23_OS_CANCELADA') then servico_b.id else servico_a.id end,
  'QA23 item ' || os.numero_os, 1, 120, 120, 0, 0, 120,
  case when os.numero_os in ('QA23_OS_AUTORIZADA', 'QA23_OS_CANCELADA') then funcionario_b.id else funcionario_a.id end,
  case os.numero_os when 'QA23_OS_ABERTA' then 60 when 'QA23_OS_AUTORIZADA' then 120 when 'QA23_OS_FECHADA' then 30 else 150 end,
  case os.numero_os when 'QA23_OS_ABERTA' then 90 when 'QA23_OS_AUTORIZADA' then 90 when 'QA23_OS_FECHADA' then 60 else 180 end,
  1
from ordens_servico os
cross join lateral (select id from funcionarios where empresa_id = 1 and matricula = 'QA23_DUPLICADO_01') funcionario_a
cross join lateral (select id from funcionarios where empresa_id = 1 and matricula = 'QA23_DUPLICADO_02') funcionario_b
cross join lateral (select id from servicos where empresa_id = 1 and nome <> 'QA23 Serviço Área B' order by id limit 1) servico_a
cross join lateral (select id from servicos where empresa_id = 1 and nome = 'QA23 Serviço Área B') servico_b
where os.empresa_id = 1 and os.numero_os like 'QA23_OS_%';

commit;
