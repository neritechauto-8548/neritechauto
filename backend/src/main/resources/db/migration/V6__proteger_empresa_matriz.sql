-- Não reclassifica nem ativa registros automaticamente. A migração só prossegue
-- quando os dados existentes já cumprem a regra de matriz ativa.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.empresa
        WHERE empresa_principal IS TRUE AND ativo IS DISTINCT FROM TRUE
    ) THEN
        RAISE EXCEPTION 'Há uma empresa principal inativa; regularize o cadastro antes de aplicar a proteção.';
    END IF;
END $$;

-- A matriz sempre deve permanecer ativa. Filiais futuras (empresa_principal = FALSE)
-- poderão ter seu próprio ciclo de status quando houver vínculo hierárquico.
ALTER TABLE public.empresa
    ADD CONSTRAINT ck_empresa_matriz_ativa
    CHECK (empresa_principal IS NOT TRUE OR ativo IS TRUE);
