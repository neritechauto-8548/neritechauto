CREATE INDEX ix_pagamentos_assinaturas_pagas_brl_periodo
    ON public.pagamentos_assinaturas (pago_em)
    WHERE status = 'PAGO' AND moeda = 'BRL' AND pago_em IS NOT NULL;
