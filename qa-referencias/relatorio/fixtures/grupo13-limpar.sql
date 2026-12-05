BEGIN;
DO $$
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'A limpeza REL-13 somente pode ocorrer no PostgreSQL DEV nerisys.';
    END IF;
    IF (SELECT empresa_id FROM usuarios WHERE email='qa.admin@neritech.test') <> 1 THEN
        RAISE EXCEPTION 'Conta QA DEV esperada não encontrada; nenhuma fixture foi removida.';
    END IF;
END $$;

DELETE FROM fin_contas_receber
 WHERE empresa_id=1 AND numero_titulo LIKE 'QA_VD13_%'
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test');
DELETE FROM ordens_servico
 WHERE empresa_id=1 AND numero_os LIKE 'QA_VD13_%'
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test');
DELETE FROM fin_tipos_documento
 WHERE empresa_id=1 AND sigla IN ('REL13A','REL13B')
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test');
DELETE FROM funcionarios
 WHERE empresa_id=1 AND matricula IN ('REL13A','REL13B')
   AND criado_por=(SELECT id FROM usuarios WHERE email='qa.admin@neritech.test');
COMMIT;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM fin_contas_receber WHERE empresa_id=1 AND numero_titulo LIKE 'QA_VD13_%')
       OR EXISTS (SELECT 1 FROM ordens_servico WHERE empresa_id=1 AND numero_os LIKE 'QA_VD13_%')
       OR EXISTS (SELECT 1 FROM fin_tipos_documento WHERE empresa_id=1 AND sigla IN ('REL13A','REL13B'))
       OR EXISTS (SELECT 1 FROM funcionarios WHERE empresa_id=1 AND matricula IN ('REL13A','REL13B')) THEN
        RAISE EXCEPTION 'A limpeza REL-13 deixou registros QA residuais.';
    END IF;
END $$;
