BEGIN;
DELETE FROM itens_entregas_materiais i
 USING entregas_materiais e
 WHERE i.entrega_id=e.id
   AND e.empresa_id IN (1,2)
   AND (e.entregue_por LIKE 'QA34_%' OR e.recebido_por LIKE 'QA34_%');
DELETE FROM entregas_materiais
 WHERE empresa_id IN (1,2)
   AND (entregue_por LIKE 'QA34_%' OR recebido_por LIKE 'QA34_%');
DELETE FROM produtos WHERE codigo_interno LIKE 'QA34_%';
COMMIT;
