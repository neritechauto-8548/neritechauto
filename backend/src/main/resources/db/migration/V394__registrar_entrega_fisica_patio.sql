-- Cada atividade pode registrar uma única saída física do veículo.
CREATE UNIQUE INDEX uq_patio_evento_entrega
    ON public.patio_atividade_eventos (empresa_id, atividade_id)
    WHERE tipo = 'ENTREGUE';
