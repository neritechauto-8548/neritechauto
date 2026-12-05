BEGIN;

DO $$
DECLARE
    qa1 BIGINT;
    qa2 BIGINT;
BEGIN
    IF current_database() <> 'nerisys' THEN
        RAISE EXCEPTION 'Fixtures REL-14 somente podem ser inseridas no PostgreSQL DEV nerisys.';
    END IF;

    SELECT id INTO qa1 FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1;
    SELECT id INTO qa2 FROM usuarios WHERE email='qa.admin02@neritech.test' AND empresa_id=2;
    IF qa1 IS NULL OR qa2 IS NULL THEN
        RAISE EXCEPTION 'As duas contas QA DEV esperadas não foram encontradas.';
    END IF;

    IF EXISTS (SELECT 1 FROM cliente WHERE nome_completo IN (
            '=1+1 QA14_CLIENTE_FORMULA', 'QA14_CLIENTE_MAIO', 'QA14_CLIENTE_JANEIRO',
            'QA14_CLIENTE_DEZEMBRO', 'QA14_CLIENTE_ANO_ATUAL', 'QA14_EMPRESA_BLOQUEADA',
            'QA14_CLIENTE_TENANT_02'))
       OR EXISTS (SELECT 1 FROM veiculos WHERE placa IN ('QA14A01','QA14B01','QA14A02'))
       OR EXISTS (SELECT 1 FROM marcas_veiculos WHERE nome IN ('QA14_MARCA_ALFA','QA14_MARCA_BETA'))
       OR EXISTS (SELECT 1 FROM modelos_veiculos WHERE nome IN ('QA14_MODELO_ALFA','QA14_MODELO_BETA'))
       OR EXISTS (SELECT 1 FROM recomendacoes_cliente WHERE descricao='QA14_RECOMENDACAO') THEN
        RAISE EXCEPTION 'Marcadores REL-14 já existem; nada foi sobrescrito.';
    END IF;
END $$;

INSERT INTO marcas_veiculos (nome, data_cadastro, data_atualizacao, criado_por, atualizado_por, empresa_id)
SELECT nome, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, qa.id, qa.id, 1
FROM (VALUES ('QA14_MARCA_ALFA'), ('QA14_MARCA_BETA')) AS marcas(nome)
CROSS JOIN (SELECT id FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1) qa;

INSERT INTO modelos_veiculos (marca_id, nome, categoria, empresa_id, data_cadastro, criado_por, atualizado_por)
SELECT marca.id, modelo.nome, 'HATCHBACK', 1, CURRENT_TIMESTAMP, qa.id, qa.id
FROM (VALUES ('QA14_MARCA_ALFA', 'QA14_MODELO_ALFA'), ('QA14_MARCA_BETA', 'QA14_MODELO_BETA')) AS modelo(marca, nome)
JOIN marcas_veiculos marca ON marca.nome=modelo.marca AND marca.empresa_id=1
CROSS JOIN (SELECT id FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1) qa;

INSERT INTO recomendacoes_cliente (empresa_id, descricao, cor, criado_por, atualizado_em)
SELECT 1, 'QA14_RECOMENDACAO', '#64748AFF', id, CURRENT_TIMESTAMP
FROM usuarios WHERE email='qa.admin@neritech.test' AND empresa_id=1;

INSERT INTO cliente (empresa_id, tipo_cliente, nome_completo, data_nascimento, sexo, status, criado_por, data_cadastro)
VALUES
    (1, 'PESSOA_FISICA', '=1+1 QA14_CLIENTE_FORMULA', DATE '1985-04-28', 'F', 'ATIVO',
     (SELECT id FROM usuarios WHERE email='qa.admin@neritech.test'), CURRENT_DATE - 3 + TIME '10:00'),
    (1, 'PESSOA_FISICA', 'QA14_CLIENTE_MAIO', DATE '1972-05-05', 'M', 'ATIVO',
     (SELECT id FROM usuarios WHERE email='qa.admin@neritech.test'), CURRENT_DATE - 2 + TIME '10:00'),
    (1, 'PESSOA_FISICA', 'QA14_CLIENTE_JANEIRO', DATE '1980-02-03', 'M', 'INATIVO',
     (SELECT id FROM usuarios WHERE email='qa.admin@neritech.test'), CURRENT_DATE - 1 + TIME '10:00'),
    (1, 'PESSOA_FISICA', 'QA14_CLIENTE_DEZEMBRO', DATE '1980-12-15', 'M', 'ATIVO',
     (SELECT id FROM usuarios WHERE email='qa.admin@neritech.test'), CURRENT_DATE - 4 + TIME '10:00'),
    (1, 'PESSOA_FISICA', 'QA14_CLIENTE_ANO_ATUAL', make_date(EXTRACT(YEAR FROM CURRENT_DATE)::int, 1, 15), 'M', 'ATIVO',
     (SELECT id FROM usuarios WHERE email='qa.admin@neritech.test'), CURRENT_DATE - 2 + TIME '10:00'),
    (1, 'PESSOA_JURIDICA', 'QA14_EMPRESA_BLOQUEADA', NULL, 'O', 'BLOQUEADO',
     (SELECT id FROM usuarios WHERE email='qa.admin@neritech.test'), CURRENT_DATE - 2 + TIME '10:00'),
    (2, 'PESSOA_FISICA', 'QA14_CLIENTE_TENANT_02', DATE '1990-07-17', 'F', 'ATIVO',
     (SELECT id FROM usuarios WHERE email='qa.admin02@neritech.test'), CURRENT_DATE - 2 + TIME '10:00');

INSERT INTO enderecos_clientes (
    empresa_id, cliente_id, cep, logradouro, numero, bairro, cidade, estado,
    principal, endereco_entrega, criado_por
)
SELECT 1, c.id, '00000-000', 'Rua de Teste', '1', 'Bairro QA', dados.cidade, dados.estado,
       dados.principal, FALSE, c.criado_por
FROM (VALUES
    ('=1+1 QA14_CLIENTE_FORMULA', 'Campinas', 'SP', TRUE),
    ('=1+1 QA14_CLIENTE_FORMULA', 'Rio de Janeiro', 'RJ', FALSE),
    ('QA14_CLIENTE_MAIO', 'Campinas', 'SP', TRUE),
    ('QA14_CLIENTE_JANEIRO', 'Santos', 'SP', TRUE)
) AS dados(nome, cidade, estado, principal)
JOIN cliente c ON c.nome_completo=dados.nome AND c.empresa_id=1;

INSERT INTO enderecos_clientes (
    empresa_id, cliente_id, cep, logradouro, numero, bairro, cidade, estado,
    principal, endereco_entrega, criado_por
)
SELECT 2, c.id, '00000-000', 'Rua de Teste', '2', 'Bairro QA', 'Curitiba', 'PR', TRUE, FALSE, c.criado_por
FROM cliente c WHERE c.nome_completo='QA14_CLIENTE_TENANT_02' AND c.empresa_id=2;

INSERT INTO veiculos (empresa_id, cliente_id, marca_id, modelo_id, placa, cor_externa, status, criado_por)
SELECT 1, c.id, marca.id, modelo.id, dados.placa, 'Cinza', 'ATIVO', c.criado_por
FROM (VALUES
    ('=1+1 QA14_CLIENTE_FORMULA', 'QA14_MARCA_ALFA', 'QA14_MODELO_ALFA', 'QA14A01'),
    ('=1+1 QA14_CLIENTE_FORMULA', 'QA14_MARCA_BETA', 'QA14_MODELO_BETA', 'QA14B01'),
    ('QA14_CLIENTE_MAIO', 'QA14_MARCA_ALFA', 'QA14_MODELO_ALFA', 'QA14A02')
) AS dados(cliente, marca, modelo, placa)
JOIN cliente c ON c.nome_completo=dados.cliente AND c.empresa_id=1
JOIN marcas_veiculos marca ON marca.nome=dados.marca AND marca.empresa_id=1
JOIN modelos_veiculos modelo ON modelo.nome=dados.modelo AND modelo.marca_id=marca.id AND modelo.empresa_id=1;

COMMIT;
