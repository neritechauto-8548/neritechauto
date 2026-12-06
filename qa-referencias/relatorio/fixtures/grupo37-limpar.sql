BEGIN;
DELETE FROM produtos_fiscais pf USING produtos p
 WHERE pf.produto_id=p.id AND left(p.codigo_interno,5)='QA37_';
DELETE FROM estoques e USING produtos p
 WHERE e.produto_id=p.id AND left(p.codigo_interno,5)='QA37_';
DELETE FROM produtos WHERE left(codigo_interno,5)='QA37_';
COMMIT;
