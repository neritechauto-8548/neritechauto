ALTER TABLE public.cadastros_trial_pendentes
    ALTER COLUMN cpf_responsavel_hmac DROP NOT NULL,
    ALTER COLUMN cpf_responsavel_cifrado DROP NOT NULL,
    ALTER COLUMN cep DROP NOT NULL,
    ALTER COLUMN senha_hash DROP NOT NULL,
    ADD CONSTRAINT ck_cadastro_trial_identidade CHECK (
        (cpf_responsavel_hmac IS NULL) = (cpf_responsavel_cifrado IS NULL)
        AND (cpf_responsavel_hmac IS NOT NULL OR cnpj_oficina_hmac IS NOT NULL)
    );

ALTER TABLE public.historico_testes
    ALTER COLUMN responsavel_cpf_hmac DROP NOT NULL,
    ADD CONSTRAINT ck_historico_teste_identidade CHECK (
        responsavel_cpf_hmac IS NOT NULL OR oficina_cnpj_hmac IS NOT NULL
    );
