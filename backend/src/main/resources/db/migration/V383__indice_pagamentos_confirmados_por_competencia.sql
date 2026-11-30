CREATE INDEX ix_pagamentos_assinaturas_confirmados_periodo
    ON public.pagamentos_assinaturas (pago_em)
    WHERE status = 'PAGO' AND pago_em IS NOT NULL;
