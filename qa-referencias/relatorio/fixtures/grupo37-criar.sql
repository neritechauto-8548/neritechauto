BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresa WHERE id=1) OR NOT EXISTS (SELECT 1 FROM empresa WHERE id=2) THEN
    RAISE EXCEPTION 'Empresas DEV QA esperadas não estão disponíveis.';
  END IF;
  IF EXISTS (SELECT 1 FROM produtos WHERE left(codigo_interno,5)='QA37_')
     OR EXISTS (SELECT 1 FROM produtos_fiscais pf JOIN produtos p ON p.id=pf.produto_id WHERE left(p.codigo_interno,5)='QA37_') THEN
    RAISE EXCEPTION 'Marcadores QA37 preexistentes; fixture não foi aplicada.';
  END IF;
END $$;

INSERT INTO produtos (empresa_id,codigo_interno,codigo_fabricante,nome,marca,aplicacao,preco_custo,preco_venda,tipo_produto,ativo) VALUES
  (1,'QA37_PROD_A','FORD-37-A','QA37 Produto Alfa',' QA37_Ford ','Aplicação QA37 Hatch 2018',101.25,150.00,'PECA',true),
  (1,'QA37_PROD_B','FORD-37-B','QA37 Produto Beta','QA37_Ford','Aplicação QA37 Sedan 2019',20.00,30.00,'PECA',true),
  (1,'QA37_PROD_C','VW-37-C','QA37 Produto Charlie','QA37_VW','Aplicação QA37 SUV 2020',50.00,75.00,'PECA',false),
  (1,'QA37_PROD_N','NO-STOCK-37','QA37 Produto Sem Estoque','QA37_Ford','Aplicação QA37 sem saldo',8.00,12.00,'PECA',true),
  (2,'QA37_TENANT_B','B-37','QA37 Tenant B Peça','QA37_TENANT_B','Isolamento tenant B',4.00,6.00,'PECA',true),
  (1,'QA37_CSV_EQ','EQ-37','=QA37_FORMULA','QA37_CSV','CSV QA37',1.00,2.00,'PECA',true),
  (1,'QA37_CSV_PLUS','PLUS-37','+QA37_FORMULA','QA37_CSV','CSV QA37',1.00,2.00,'PECA',true),
  (1,'QA37_CSV_MINUS','MINUS-37','-QA37_FORMULA','QA37_CSV','CSV QA37',1.00,2.00,'PECA',true),
  (1,'QA37_CSV_AT','AT-37','@QA37_FORMULA','QA37_CSV','CSV QA37',1.00,2.00,'PECA',true);

INSERT INTO produtos (empresa_id,codigo_interno,codigo_fabricante,nome,marca,preco_custo,preco_venda,tipo_produto,ativo)
SELECT 1,'QA37_PERF_'||lpad(n::text,4,'0'),'PERF-'||lpad(n::text,4,'0'),
       'QA37 Performance '||lpad(n::text,4,'0'),'QA37_PERF',1.00,2.00,'PECA',true
  FROM generate_series(1,1000) n;

INSERT INTO estoques (empresa_id,produto_id,quantidade_atual,custo_real,localizacao)
SELECT p.empresa_id,p.id,
       CASE p.codigo_interno WHEN 'QA37_PROD_A' THEN 5 WHEN 'QA37_PROD_B' THEN 0 WHEN 'QA37_PROD_C' THEN 2 ELSE 1 END,
       CASE p.codigo_interno WHEN 'QA37_PROD_A' THEN 112.75 WHEN 'QA37_PROD_B' THEN 20 WHEN 'QA37_PROD_C' THEN 52 ELSE 1 END,
       CASE p.codigo_interno WHEN 'QA37_PROD_A' THEN 'A1' WHEN 'QA37_PROD_B' THEN 'B2' WHEN 'QA37_PROD_C' THEN 'C1'
            WHEN 'QA37_PROD_N' THEN NULL WHEN 'QA37_TENANT_B' THEN 'B-ONLY'
            WHEN 'QA37_CSV_EQ' THEN 'CSV1' WHEN 'QA37_CSV_PLUS' THEN 'CSV2'
            WHEN 'QA37_CSV_MINUS' THEN 'CSV3' WHEN 'QA37_CSV_AT' THEN 'CSV4' ELSE 'PERF' END
  FROM produtos p WHERE left(p.codigo_interno,5)='QA37_' AND p.codigo_interno<>'QA37_PROD_N';

INSERT INTO produtos_fiscais (produto_id,empresa_id,cfop)
SELECT id,empresa_id,'5102' FROM produtos WHERE codigo_interno='QA37_PROD_A';

COMMIT;
