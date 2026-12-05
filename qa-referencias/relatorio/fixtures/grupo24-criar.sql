begin;

do $$
begin
  if exists (select 1 from ordens_servico where numero_os like 'QA24_OS_%')
     or exists (select 1 from status_os where codigo like 'QA24_%')
     or exists (select 1 from funcionarios where matricula like 'QA24_%')
     or exists (select 1 from departamentos_contabio where codigo like 'QA24_%')
     or exists (select 1 from servicos where nome like 'QA24_%')
     or exists (select 1 from veiculos where placa = 'Q24HV24')
     or exists (select 1 from marcas_veiculos where nome = 'QA24 Marca') then
    raise exception 'Marcadores QA24 preexistentes; fixture não será duplicada.';
  end if;
  if not exists (select 1 from cliente where empresa_id = 1)
     or not exists (select 1 from usuarios where id = 1 and empresa_id = 1) then
    raise exception 'Pré-requisitos DEV QA da empresa 1 não estão disponíveis.';
  end if;
end $$;

insert into funcionarios (empresa_id, matricula, nome_completo, status)
values (1, 'QA24_CUSTO', '=1+1 QA24 Mecânicos', 'ATIVO');

insert into departamentos_contabio (empresa_id, descricao, codigo, ativo, ordem)
values (1, 'QA24 Área', 'QA24_AREA', true, 998);

insert into servicos (empresa_id, nome, preco_base, custo, area_id)
select 1, 'QA24 Serviço', 200, 50, id
from departamentos_contabio where empresa_id = 1 and codigo = 'QA24_AREA';

insert into status_os (empresa_id, nome, codigo, finaliza_os, cancela_os, exige_aprovacao, ativo)
values
  (1, 'QA24 Aberta', 'QA24_ABERTA', false, false, false, true),
  (1, 'QA24 Autorizada', 'QA24_AUTORIZADA', false, false, false, true),
  (1, 'QA24 Fechada', 'QA24_FECHADA', true, false, false, true),
  (1, 'QA24 Cancelada', 'QA24_CANCELADA', true, true, false, true);

insert into marcas_veiculos (nome, data_cadastro, data_atualizacao, criado_por, atualizado_por, empresa_id)
values ('QA24 Marca', current_timestamp, current_timestamp, 1, 1, 1);

insert into modelos_veiculos (marca_id, nome, categoria, empresa_id, data_cadastro)
select id, 'QA24 Modelo', 'AUTOMOVEL', 1, current_timestamp
from marcas_veiculos where empresa_id = 1 and nome = 'QA24 Marca';

insert into anos_modelo (modelo_id, ano_fabricacao, ano_modelo, empresa_id, data_cadastro)
select id, 2024, 2025, 1, current_timestamp
from modelos_veiculos where empresa_id = 1 and nome = 'QA24 Modelo';

insert into veiculos (empresa_id, cliente_id, placa, marca_id, modelo_id, ano_modelo_id)
select 1, c.id, 'Q24HV24', m.id, mo.id, am.id
from (select id from cliente where empresa_id = 1 order by id limit 1) c
cross join marcas_veiculos m
join modelos_veiculos mo on mo.marca_id = m.id and mo.empresa_id = 1
join anos_modelo am on am.modelo_id = mo.id and am.empresa_id = 1
where m.empresa_id = 1 and m.nome = 'QA24 Marca';

insert into ordens_servico (
  empresa_id, numero_os, veiculo_id, status_id, tipo_os, data_abertura,
  data_aprovacao_cliente, data_fim_execucao, data_entrega, aprovado_cliente, valor_total
)
select 1, 'QA24_OS_' || dados.chave, v.id, st.id, dados.tipo,
  timestamp '2026-04-03 09:00:00', timestamp '2026-04-10 09:00:00',
  timestamp '2026-04-15 09:00:00', timestamp '2026-04-20 09:00:00', dados.aprovado, 200
from (values
  ('ABERTA', 'QA24_ABERTA', 'MANUTENCAO', false),
  ('AUTORIZADA', 'QA24_AUTORIZADA', 'REPARO', true),
  ('FECHADA', 'QA24_FECHADA', 'REVISAO', true),
  ('CANCELADA', 'QA24_CANCELADA', 'GARANTIA', true)
) as dados(chave, codigo_status, tipo, aprovado)
join status_os st on st.empresa_id = 1 and st.codigo = dados.codigo_status
cross join lateral (select id from veiculos where empresa_id = 1 and placa = 'Q24HV24') v;

insert into itens_os_servicos (
  ordem_servico_id, servico_id, descricao, quantidade, valor_unitario, valor_total, desconto_percentual,
  desconto_valor, valor_final, mecanico_executor_id, tempo_execucao_previsto, tempo_execucao_real, empresa_id
)
select os.id, s.id, 'QA24 item ' || os.numero_os, 1, 200, 200, 0, 0, 200, f.id,
  dados.previsto_minutos, dados.real_minutos, 1
from ordens_servico os
join (values ('ABERTA', 15, 30), ('AUTORIZADA', 30, 60), ('FECHADA', 45, 90), ('CANCELADA', 60, 120))
  as dados(chave, previsto_minutos, real_minutos) on os.numero_os = 'QA24_OS_' || dados.chave
cross join lateral (select id from funcionarios where empresa_id = 1 and matricula = 'QA24_CUSTO') f
cross join lateral (select id from servicos where empresa_id = 1 and nome = 'QA24 Serviço') s
where os.empresa_id = 1 and os.numero_os like 'QA24_OS_%';

commit;
