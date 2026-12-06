BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id=1) OR NOT EXISTS (SELECT 1 FROM empresa WHERE id=2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;
  IF EXISTS (SELECT 1 FROM produtos WHERE left(codigo_interno,5)='QA35_')
     OR EXISTS (SELECT 1 FROM movimentacoes_estoque WHERE left(documento_numero,5)='QA35_') THEN
    RAISE EXCEPTION 'Marcadores QA35 preexistentes; fixture não foi aplicada.';
  END IF;
END $$;

INSERT INTO produtos (empresa_id,codigo_interno,nome,preco_custo,preco_venda,tipo_produto,ativo) VALUES
  (1,'QA35_PECA_A','QA35 Peça A',12,20,'PECA',true),
  (1,'QA35_INSUMO_B','QA35 Insumo B',5,9,'INSUMO',true),
  (1,'QA35_PECA_INATIVA','QA35 Peça Inativa',7,13,'PECA',false),
  (2,'QA35_TENANT_B','QA35 Peça Empresa B',8,15,'PECA',true),
  (1,'QA35_CSV_FORMULA','=QA35_FORMULA',1,2,'PECA',true),
  (1,'QA35_CSV_PLUS','+QA35_FORMULA',1,2,'PECA',true),
  (1,'QA35_CSV_MINUS','-QA35_FORMULA',1,2,'PECA',true),
  (1,'QA35_CSV_AT','@QA35_FORMULA',1,2,'PECA',true);

INSERT INTO produtos (empresa_id,codigo_interno,nome,preco_custo,preco_venda,tipo_produto)
SELECT 1,'QA35_PERF_'||lpad(n::text,4,'0'),'QA35 Performance '||lpad(n::text,4,'0'),1,2,'PECA'
FROM generate_series(1,1000) n;

INSERT INTO estoques (empresa_id,produto_id,quantidade_atual)
SELECT p.empresa_id,p.id,CASE p.codigo_interno
  WHEN 'QA35_PECA_A' THEN 7 WHEN 'QA35_INSUMO_B' THEN 0
  WHEN 'QA35_PECA_INATIVA' THEN 4 WHEN 'QA35_TENANT_B' THEN 12
  WHEN 'QA35_CSV_FORMULA' THEN 5 ELSE 1 END
FROM produtos p WHERE left(p.codigo_interno,5)='QA35_';

INSERT INTO movimentacoes_estoque (
 empresa_id,produto_id,tipo_movimentacao,quantidade,quantidade_anterior,quantidade_atual,
 valor_unitario,valor_total,documento_numero,data_movimentacao,usuario_responsavel
)
SELECT p.empresa_id,p.id,v.tipo,v.quantidade,v.anterior,v.atual,v.unitario,v.total,v.documento,
       v.data_mov::timestamp,1
FROM (VALUES
  ('QA35_PECA_A','SAIDA',3,10,7,12,36,'QA35_A_SAIDA',(current_date+30)::date),
  ('QA35_PECA_A','AJUSTE',2,7,9,12,24,'QA35_A_AJUSTE',(current_date+30)::date),
  ('QA35_INSUMO_B','ENTRADA',5,0,5,5,25,'QA35_B_ENTRADA',(current_date+30)::date),
  ('QA35_PECA_INATIVA','PERDA',1,5,4,7,7,'QA35_C_PERDA',(current_date+30)::date),
  ('QA35_TENANT_B','SAIDA',2,14,12,8,16,'QA35_B_SAIDA',(current_date+30)::date),
  ('QA35_CSV_FORMULA','SAIDA',1,6,5,1,1,'QA35_FORMULA',(current_date+30)::date)
) AS v(codigo,tipo,quantidade,anterior,atual,unitario,total,documento,data_mov)
JOIN produtos p ON p.codigo_interno=v.codigo;

INSERT INTO movimentacoes_estoque (
 empresa_id,produto_id,tipo_movimentacao,quantidade,quantidade_anterior,quantidade_atual,
 valor_unitario,valor_total,documento_numero,data_movimentacao,usuario_responsavel
)
SELECT 1,p.id,'SAIDA',1,2,1,1,1,'QA35_PERF_'||substring(p.codigo_interno from 11),(current_date+365)::timestamp,1
FROM produtos p WHERE p.empresa_id=1 AND p.codigo_interno LIKE 'QA35_PERF_%';
COMMIT;
