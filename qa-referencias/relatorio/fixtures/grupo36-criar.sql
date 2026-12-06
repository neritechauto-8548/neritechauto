BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id=1) OR NOT EXISTS (SELECT 1 FROM empresa WHERE id=2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;
  IF EXISTS (SELECT 1 FROM produtos WHERE left(codigo_interno,5)='QA36_')
     OR EXISTS (SELECT 1 FROM movimentacoes_estoque WHERE left(documento_numero,5)='QA36_') THEN
    RAISE EXCEPTION 'Marcadores QA36 preexistentes; fixture não foi aplicada.';
  END IF;
END $$;

INSERT INTO produtos (empresa_id,codigo_interno,nome,preco_custo,preco_venda,tipo_produto,estoque_minimo,ativo) VALUES
  (1,'QA36_PECA_AT_MIN','QA36 Peça no mínimo',1,2,'PECA',5,true),
  (1,'QA36_PECA_BELOW','QA36 Peça abaixo',1,2,'PECA',5,true),
  (1,'QA36_PECA_INACTIVE','QA36 Peça inativa',1,2,'PECA',5,false),
  (1,'QA36_PECA_ZERO_MIN','QA36 Peça mínimo zero',1,2,'PECA',0,true),
  (1,'QA36_PECA_NO_STOCK','QA36 Peça sem saldo cadastrado',1,2,'PECA',NULL,true),
  (1,'QA36_PECA_ZERO_MIN_ABOVE','QA36 Peça acima do mínimo zero',1,2,'PECA',0,true),
  (1,'QA36_INSUMO_BELOW','QA36 Insumo abaixo',1,2,'INSUMO',4,true),
  (2,'QA36_TENANT_B','QA36 Peça empresa B',1,2,'PECA',5,true),
  (1,'QA36_CSV_EQ','=QA36_FORMULA',1,2,'PECA',4,true),
  (1,'QA36_CSV_PLUS','+QA36_FORMULA',1,2,'PECA',4,true),
  (1,'QA36_CSV_MINUS','-QA36_FORMULA',1,2,'PECA',4,true),
  (1,'QA36_CSV_AT','@QA36_FORMULA',1,2,'PECA',4,true);

INSERT INTO produtos (empresa_id,codigo_interno,nome,preco_custo,preco_venda,tipo_produto,estoque_minimo,ativo)
SELECT 1,'QA36_PERF_'||lpad(n::text,4,'0'),'QA36 Performance '||lpad(n::text,4,'0'),1,2,'PECA',1,true
FROM generate_series(1,1000) n;

INSERT INTO estoques (empresa_id,produto_id,quantidade_atual)
SELECT p.empresa_id,p.id,
       CASE p.codigo_interno
         WHEN 'QA36_PECA_AT_MIN' THEN 5
         WHEN 'QA36_PECA_BELOW' THEN 2
         WHEN 'QA36_PECA_INACTIVE' THEN 1
         WHEN 'QA36_PECA_ZERO_MIN' THEN 0
         WHEN 'QA36_PECA_ZERO_MIN_ABOVE' THEN 1
         WHEN 'QA36_INSUMO_BELOW' THEN 1
         ELSE 0
       END
FROM produtos p
WHERE left(p.codigo_interno,5)='QA36_' AND p.codigo_interno<>'QA36_PECA_NO_STOCK';
COMMIT;
