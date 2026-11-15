CREATE TABLE fin_condicao_pagamento_parcelas (
    id BIGSERIAL PRIMARY KEY,
    condicao_pagamento_id BIGINT NOT NULL REFERENCES fin_condicoes_pagamento(id) ON DELETE CASCADE,
    intervalo_dias INTEGER NOT NULL CHECK (intervalo_dias >= 0),
    percentual NUMERIC(7,4) NOT NULL CHECK (percentual > 0 AND percentual <= 100),
    ordem INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT uk_fin_cond_pag_parcela_ordem UNIQUE (condicao_pagamento_id, ordem)
);
CREATE INDEX idx_fin_cond_pag_parcela_condicao ON fin_condicao_pagamento_parcelas(condicao_pagamento_id);

INSERT INTO fin_condicao_pagamento_parcelas (condicao_pagamento_id, intervalo_dias, percentual, ordem)
SELECT c.id,
       GREATEST(COALESCE(c.intervalo_dias, 30), 0) * s.ordem,
       CASE WHEN s.ordem = GREATEST(COALESCE(c.numero_parcelas, 1), 1)
            THEN 100.0000 - ROUND(100.0 / GREATEST(COALESCE(c.numero_parcelas, 1), 1), 4) * (s.ordem - 1)
            ELSE ROUND(100.0 / GREATEST(COALESCE(c.numero_parcelas, 1), 1), 4) END,
       s.ordem
FROM fin_condicoes_pagamento c
CROSS JOIN LATERAL generate_series(1, GREATEST(COALESCE(c.numero_parcelas, 1), 1)) AS s(ordem);
