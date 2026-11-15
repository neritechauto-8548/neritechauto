INSERT INTO fabricantes_pecas (empresa_id, descricao, ativo, bloqueado, versao)
SELECT empresa.id, fabricante.descricao, TRUE, FALSE, 0
FROM empresa
CROSS JOIN (VALUES
    ('FREMAX'),
    ('NYTRON'),
    ('WLD WILMARDIESEL'),
    ('TRACTOR AUTOMOTIVO')
) AS fabricante(descricao)
WHERE NOT EXISTS (
    SELECT 1
    FROM fabricantes_pecas existente
    WHERE existente.empresa_id = empresa.id
      AND lower(trim(existente.descricao)) = lower(trim(fabricante.descricao))
);
