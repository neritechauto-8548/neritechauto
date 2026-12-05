BEGIN;
DO $$
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'A limpeza REL-12 somente pode ocorrer no PostgreSQL DEV nerisys.';
    END IF;
    IF (SELECT count(DISTINCT empresa_id) FROM usuarios
        WHERE email IN ('qa.admin@neritech.test', 'qa.admin02@neritech.test')) <> 2 THEN
        RAISE EXCEPTION 'As duas contas QA esperadas não foram encontradas; nenhuma fixture foi removida.';
    END IF;
END $$;
DELETE FROM ordens_servico
 WHERE empresa_id IN (SELECT empresa_id FROM usuarios
                      WHERE email IN ('qa.admin@neritech.test', 'qa.admin02@neritech.test'))
   AND numero_os LIKE 'QA_VD12_%';
DELETE FROM cliente
 WHERE empresa_id = (SELECT empresa_id FROM usuarios WHERE email = 'qa.admin02@neritech.test')
   AND criado_por = (SELECT id FROM usuarios WHERE email = 'qa.admin02@neritech.test')
   AND nome_completo = 'REL12 Cliente QA Empresa B';
DELETE FROM funcionarios
 WHERE empresa_id = (SELECT empresa_id FROM usuarios WHERE email = 'qa.admin@neritech.test')
   AND criado_por = (SELECT id FROM usuarios WHERE email = 'qa.admin@neritech.test')
   AND matricula = 'REL12_VD02' AND nome_completo = 'REL12 Vendedor QA 02';
COMMIT;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM ordens_servico
               WHERE empresa_id IN (SELECT empresa_id FROM usuarios
                                    WHERE email IN ('qa.admin@neritech.test', 'qa.admin02@neritech.test'))
                 AND numero_os LIKE 'QA_VD12_%')
       OR EXISTS (SELECT 1 FROM itens_os_produtos p JOIN ordens_servico os ON os.id = p.ordem_servico_id
                  WHERE os.empresa_id IN (SELECT empresa_id FROM usuarios
                                          WHERE email IN ('qa.admin@neritech.test', 'qa.admin02@neritech.test'))
                    AND os.numero_os LIKE 'QA_VD12_%')
       OR EXISTS (SELECT 1 FROM cliente
                  WHERE empresa_id = (SELECT empresa_id FROM usuarios WHERE email = 'qa.admin02@neritech.test')
                    AND criado_por = (SELECT id FROM usuarios WHERE email = 'qa.admin02@neritech.test')
                    AND nome_completo = 'REL12 Cliente QA Empresa B')
       OR EXISTS (SELECT 1 FROM funcionarios
                  WHERE empresa_id = (SELECT empresa_id FROM usuarios WHERE email = 'qa.admin@neritech.test')
                    AND criado_por = (SELECT id FROM usuarios WHERE email = 'qa.admin@neritech.test')
                    AND matricula = 'REL12_VD02' AND nome_completo = 'REL12 Vendedor QA 02') THEN
        RAISE EXCEPTION 'A limpeza REL-12 deixou registros QA residuais.';
    END IF;
END $$;
