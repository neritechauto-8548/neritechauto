-- Mantém os limites dos campos e alinha os tipos JDBC com os mapeamentos JPA.
ALTER TABLE public.cliente ALTER COLUMN sexo TYPE character(1);
ALTER TABLE public.funcionarios
    ALTER COLUMN sexo TYPE character(1),
    ALTER COLUMN estado TYPE varchar(2);
ALTER TABLE public.enderecos_clientes ALTER COLUMN estado TYPE varchar(2);
ALTER TABLE public.enderecos_empresa ALTER COLUMN estado TYPE varchar(2);
ALTER TABLE public.fornecedores ALTER COLUMN estado TYPE varchar(2);
ALTER TABLE public.seguradoras ALTER COLUMN estado TYPE varchar(2);
ALTER TABLE public.propostas_orcamento ALTER COLUMN token_cliente_hash TYPE varchar(64);
