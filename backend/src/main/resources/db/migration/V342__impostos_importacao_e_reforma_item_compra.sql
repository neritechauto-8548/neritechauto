CREATE TABLE tributos_reforma_item_compra (
    item_compra_id BIGINT PRIMARY KEY REFERENCES itens_lancamento_compra(id) ON DELETE CASCADE,
    ii_base_calculo NUMERIC(14,2), ii_despesas_aduaneiras NUMERIC(14,2), ii_valor NUMERIC(14,2), ii_iof NUMERIC(14,2),
    cst_ibs_cbs VARCHAR(10), classificacao_tributaria VARCHAR(30), base_calculo NUMERIC(14,2),
    ibs_uf_aliquota NUMERIC(9,4), ibs_uf_reducao_aliquota NUMERIC(9,4), ibs_uf_aliquota_efetiva NUMERIC(9,4), ibs_uf_percentual_diferimento NUMERIC(9,4), ibs_uf_valor_diferimento NUMERIC(14,2), ibs_uf_cashback NUMERIC(14,2), ibs_uf_valor NUMERIC(14,2),
    ibs_municipio_aliquota NUMERIC(9,4), ibs_municipio_reducao_aliquota NUMERIC(9,4), ibs_municipio_aliquota_efetiva NUMERIC(9,4), ibs_municipio_percentual_diferimento NUMERIC(9,4), ibs_municipio_valor_diferimento NUMERIC(14,2), ibs_municipio_cashback NUMERIC(14,2), ibs_municipio_valor NUMERIC(14,2),
    cbs_aliquota NUMERIC(9,4), cbs_reducao_aliquota NUMERIC(9,4), cbs_aliquota_efetiva NUMERIC(9,4), cbs_percentual_diferimento NUMERIC(9,4), cbs_valor_diferimento NUMERIC(14,2), cbs_cashback NUMERIC(14,2), cbs_valor NUMERIC(14,2),
    ibs_valor_total NUMERIC(14,2), codigo_credito_presumido VARCHAR(30), credito_presumido_base_calculo NUMERIC(14,2),
    credito_presumido_ibs_aliquota NUMERIC(9,4), credito_presumido_ibs_valor NUMERIC(14,2), credito_presumido_ibs_suspensivo NUMERIC(14,2), credito_presumido_cbs_aliquota NUMERIC(9,4), credito_presumido_cbs_valor NUMERIC(14,2), credito_presumido_cbs_suspensivo NUMERIC(14,2),
    zfm_periodo_apuracao VARCHAR(20), zfm_classificacao_apropriacao VARCHAR(30), zfm_valor_saldo_devedor NUMERIC(14,2),
    cst_regular VARCHAR(10), classificacao_regular VARCHAR(30), regular_ibs_uf_aliquota NUMERIC(9,4), regular_ibs_uf_valor NUMERIC(14,2), regular_ibs_municipio_aliquota NUMERIC(9,4), regular_ibs_municipio_valor NUMERIC(14,2), regular_cbs_aliquota NUMERIC(9,4), regular_cbs_valor NUMERIC(14,2),
    governamental_ibs_uf_aliquota NUMERIC(9,4), governamental_ibs_uf_valor NUMERIC(14,2), governamental_ibs_municipio_aliquota NUMERIC(9,4), governamental_ibs_municipio_valor NUMERIC(14,2), governamental_cbs_aliquota NUMERIC(9,4), governamental_cbs_valor NUMERIC(14,2),
    monofasico_quantidade NUMERIC(14,4), monofasico_ibs_aliquota_ad_rem NUMERIC(14,4), monofasico_ibs_valor NUMERIC(14,2), monofasico_cbs_aliquota_ad_rem NUMERIC(14,4), monofasico_cbs_valor NUMERIC(14,2),
    monofasico_retencao_quantidade NUMERIC(14,4), monofasico_retencao_ibs_aliquota_ad_rem NUMERIC(14,4), monofasico_retencao_ibs_valor NUMERIC(14,2), monofasico_retencao_cbs_aliquota_ad_rem NUMERIC(14,4), monofasico_retencao_cbs_valor NUMERIC(14,2),
    monofasico_anterior_quantidade NUMERIC(14,4), monofasico_anterior_ibs_aliquota_ad_rem NUMERIC(14,4), monofasico_anterior_ibs_valor NUMERIC(14,2), monofasico_anterior_cbs_aliquota_ad_rem NUMERIC(14,4), monofasico_anterior_cbs_valor NUMERIC(14,2),
    diferimento_ibs_percentual NUMERIC(9,4), diferimento_ibs_valor NUMERIC(14,2), diferimento_cbs_percentual NUMERIC(9,4), diferimento_cbs_valor NUMERIC(14,2), diferimento_ibs_total NUMERIC(14,2), diferimento_cbs_total NUMERIC(14,2),
    ajuste_periodo_apuracao VARCHAR(20), ajuste_valor_ibs NUMERIC(14,2), ajuste_valor_cbs NUMERIC(14,2),
    transferencia_ibs_valor NUMERIC(14,2), transferencia_cbs_valor NUMERIC(14,2), estorno_ibs_valor NUMERIC(14,2), estorno_cbs_valor NUMERIC(14,2),
    atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_tributos_reforma_item_compra_atualizado ON tributos_reforma_item_compra(atualizado_em);
