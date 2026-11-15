-- Recupera os dados de descrição e configuração do endereço no modelo atual.
-- As colunas antigas foram removidas na V194; não há valor histórico a restaurar.
ALTER TABLE enderecos_clientes
    ADD COLUMN IF NOT EXISTS descricao VARCHAR(255),
    ADD COLUMN IF NOT EXISTS endereco_entrega BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS principal BOOLEAN NOT NULL DEFAULT FALSE;

-- Mantém o primeiro endereço já cadastrado como principal para preservar a
-- seleção que a tela anterior fazia ao carregar o primeiro registro.
WITH enderecos_ordenados AS (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY empresa_id, cliente_id ORDER BY id) AS ordem
    FROM enderecos_clientes
)
UPDATE enderecos_clientes endereco
SET principal = TRUE
FROM enderecos_ordenados ordenado
WHERE endereco.id = ordenado.id AND ordenado.ordem = 1
  AND NOT EXISTS (
      SELECT 1 FROM enderecos_clientes existente
      WHERE existente.empresa_id = endereco.empresa_id
        AND existente.cliente_id = endereco.cliente_id
        AND existente.principal = TRUE
  );

CREATE UNIQUE INDEX IF NOT EXISTS uq_enderecos_clientes_principal
    ON enderecos_clientes (empresa_id, cliente_id)
    WHERE principal = TRUE;
