-- O catálogo FIPE é mantido por oficina; nomes iguais podem existir em empresas distintas.
ALTER TABLE public.marcas_veiculos
    DROP CONSTRAINT IF EXISTS marcas_veiculos_nome_key;

ALTER TABLE public.marcas_veiculos
    ADD CONSTRAINT uk_marcas_veiculos_empresa_nome UNIQUE (empresa_id, nome);
