-- Uma atividade de pátio pode ter entrada planejada antes da chegada física.
-- No máximo uma confirmação de recepção pode existir por atividade.
CREATE UNIQUE INDEX uq_patio_evento_recepcao
    ON public.patio_atividade_eventos (empresa_id, atividade_id)
    WHERE tipo = 'RECEBIDA';
