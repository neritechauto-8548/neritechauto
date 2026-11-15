package com.neritech.saas.relatorios.dto;

import java.math.BigDecimal;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class VendaDiretaItemRelatorio {
    private String codigo;
    private String descricao;
    private String localizacao;
    private BigDecimal quantidade;
    private BigDecimal valorUnitario;
    private BigDecimal desconto;
    private BigDecimal valorTotal;
}
