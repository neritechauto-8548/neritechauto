BEGIN;
DO $$
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'A limpeza REL-14 somente pode ocorrer no PostgreSQL DEV nerisys.';
    END IF;
    IF (SELECT empresa_id FROM usuarios WHERE email='qa.admin@neritech.test') <> 1
       OR (SELECT empresa_id FROM usuarios WHERE email='qa.admin02@neritech.test') <> 2 THEN
        RAISE EXCEPTION 'As contas QA DEV esperadas não foram encontradas; nenhuma fixture foi removida.';
    END IF;
END $$;

DELETE FROM veiculos
 WHERE empresa_id=1 AND placa IN ('QA14A01','QA14B01','QA14A02')
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1);
DELETE FROM enderecos_clientes
 WHERE cliente_id IN (
     SELECT id FROM cliente
      WHERE nome_completo IN ('=1+1 QA14_CLIENTE_FORMULA','QA14_CLIENTE_MAIO',
          'QA14_CLIENTE_JANEIRO','QA14_CLIENTE_DEZEMBRO','QA14_CLIENTE_ANO_ATUAL',
          'QA14_EMPRESA_BLOQUEADA','QA14_CLIENTE_TENANT_02')
        AND criado_por IN (SELECT id FROM usuarios WHERE email IN ('qa.admin@neritech.test','qa.admin02@neritech.test'))
 ) AND criado_por IN (SELECT id FROM usuarios WHERE email IN ('qa.admin@neritech.test','qa.admin02@neritech.test'));
DELETE FROM cliente
 WHERE nome_completo IN ('=1+1 QA14_CLIENTE_FORMULA','QA14_CLIENTE_MAIO',
     'QA14_CLIENTE_JANEIRO','QA14_CLIENTE_DEZEMBRO','QA14_CLIENTE_ANO_ATUAL',
     'QA14_EMPRESA_BLOQUEADA')
   AND empresa_id=1
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1);
DELETE FROM cliente
 WHERE nome_completo='QA14_CLIENTE_TENANT_02'
   AND empresa_id=2
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin02@neritech.test' AND empresa_id=2);
DELETE FROM recomendacoes_cliente
 WHERE empresa_id=1 AND descricao='QA14_RECOMENDACAO'
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1);
DELETE FROM modelos_veiculos
 WHERE empresa_id=1 AND nome IN ('QA14_MODELO_ALFA','QA14_MODELO_BETA')
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1);
DELETE FROM marcas_veiculos
 WHERE empresa_id=1 AND nome IN ('QA14_MARCA_ALFA','QA14_MARCA_BETA')
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1);
COMMIT;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cliente WHERE nome_completo IN (
            '=1+1 QA14_CLIENTE_FORMULA','QA14_CLIENTE_MAIO','QA14_CLIENTE_JANEIRO',
            'QA14_CLIENTE_DEZEMBRO','QA14_CLIENTE_ANO_ATUAL','QA14_EMPRESA_BLOQUEADA',
            'QA14_CLIENTE_TENANT_02'))
       OR EXISTS (SELECT 1 FROM veiculos WHERE placa IN ('QA14A01','QA14B01','QA14A02'))
       OR EXISTS (SELECT 1 FROM marcas_veiculos WHERE nome IN ('QA14_MARCA_ALFA','QA14_MARCA_BETA'))
       OR EXISTS (SELECT 1 FROM modelos_veiculos WHERE nome IN ('QA14_MODELO_ALFA','QA14_MODELO_BETA'))
       OR EXISTS (SELECT 1 FROM recomendacoes_cliente WHERE descricao='QA14_RECOMENDACAO') THEN
        RAISE EXCEPTION 'A limpeza REL-14 deixou registros QA residuais.';
    END IF;
END $$;
