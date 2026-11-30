-- Protege a associação cliente/empresa de novas ordens e impede excluir
-- clientes referenciados pelo histórico. Registros legados são preservados
-- para auditoria antes de uma validação retroativa da constraint.
ALTER TABLE public.ordens_servico
    ADD CONSTRAINT fk_ordens_servico_cliente_empresa
    FOREIGN KEY (cliente_id, empresa_id)
    REFERENCES public.cliente (id, empresa_id)
    NOT VALID;
