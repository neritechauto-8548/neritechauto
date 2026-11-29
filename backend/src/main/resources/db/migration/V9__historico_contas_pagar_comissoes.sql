ALTER TABLE fin_comissao_conta_pagar
    ADD COLUMN ativa boolean NOT NULL DEFAULT true;

UPDATE fin_comissao_conta_pagar vinculo
SET ativa = false
FROM fin_contas_pagar conta
WHERE conta.id = vinculo.conta_pagar_id
  AND conta.empresa_id = vinculo.empresa_id
  AND conta.status = 'CANCELADO'
  AND COALESCE(conta.valor_pago, 0) = 0;

CREATE UNIQUE INDEX uk_fin_comissao_conta_pagar_ativa
    ON fin_comissao_conta_pagar (empresa_id, comissao_id)
    WHERE ativa;

ALTER TABLE fin_comissao_conta_pagar
    DROP CONSTRAINT fin_comissao_conta_pagar_empresa_id_comissao_id_key;
