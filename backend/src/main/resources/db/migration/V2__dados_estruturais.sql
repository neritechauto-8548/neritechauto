-- Catálogo comercial vigente e plano administrativo interno.
INSERT INTO public.planos_assinatura
    (nome, descricao, preco_mensal, preco_anual, max_usuarios, nivel, ativo)
VALUES
    ('NeriTech Pro', 'Plano ideal para oficinas em crescimento. Inclui operacional completo e Relatórios Gerenciais.', 79.90, 799.00, 5, 1, true),
    ('NeriTech Ultra', 'Plano completo com Financeiro, Fiscal, Auditoria e Relatórios Avançados.', 230.00, 2300.00, 20, 2, true),
    ('NeriTech Admin', 'Plano administrativo com acesso total às ferramentas e relatórios.', 0.00, 0.00, 999, 3, true);
