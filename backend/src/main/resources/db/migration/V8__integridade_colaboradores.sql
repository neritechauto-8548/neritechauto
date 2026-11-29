-- Preserva CPFs legados com máscara e impede duplicidade entre representações.
CREATE UNIQUE INDEX uq_funcionarios_empresa_cpf_normalizado
    ON public.funcionarios (empresa_id, translate(cpf, '.- ', ''))
    WHERE cpf IS NOT NULL AND translate(cpf, '.- ', '') <> '';

CREATE UNIQUE INDEX uq_funcionarios_empresa_usuario
    ON public.funcionarios (empresa_id, usuario_id)
    WHERE usuario_id IS NOT NULL;

CREATE FUNCTION public.proteger_historico_funcionario() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    vinculo record;
    encontrado boolean;
BEGIN
    -- Intercepta as FKs que, de outro modo, apagariam ou desvinculariam histórico.
    FOR vinculo IN
        SELECT c.conrelid::regclass AS tabela, a.attname AS coluna
        FROM pg_catalog.pg_constraint c
        JOIN pg_catalog.pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
        WHERE c.confrelid = 'public.funcionarios'::regclass
          AND c.contype = 'f' AND c.confdeltype IN ('c', 'n', 'd')
          AND c.conrelid <> 'public.rh_funcionario_contatos'::regclass
    LOOP
        EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %I = $1)', vinculo.tabela, vinculo.coluna)
            INTO encontrado USING OLD.id;
        IF encontrado THEN
            RAISE EXCEPTION 'Funcionário possui histórico vinculado' USING ERRCODE = '23503';
        END IF;
    END LOOP;

    -- Referências operacionais legadas sem FK.
    IF OLD.usuario_id IS NOT NULL
        OR EXISTS (SELECT 1 FROM public.tempos_execucao WHERE funcionario_id = OLD.id)
        OR EXISTS (SELECT 1 FROM public.fin_fluxo_caixa WHERE funcionario_id = OLD.id)
        OR EXISTS (SELECT 1 FROM public.agd_disponibilidade_agenda WHERE funcionario_id = OLD.id)
        OR EXISTS (SELECT 1 FROM public.agd_bloqueios_agenda WHERE funcionario_id = OLD.id)
        OR EXISTS (SELECT 1 FROM public.agd_agendamentos WHERE empresa_id = OLD.empresa_id
                   AND (mecanico_alocado_id = OLD.id OR mecanico_preferido_id = OLD.id))
    THEN
        RAISE EXCEPTION 'Funcionário possui histórico ou usuário vinculado' USING ERRCODE = '23503';
    END IF;
    RETURN OLD;
END;
$$;

CREATE TRIGGER proteger_historico_funcionario
    BEFORE DELETE ON public.funcionarios
    FOR EACH ROW EXECUTE FUNCTION public.proteger_historico_funcionario();
