package com.neritech.saas.estoque.dto;

import java.math.BigDecimal;

public record AjusteEstoqueProdutoResponse(
        Long id,
        String nome,
        String codigoInterno,
        String tipoProduto,
        BigDecimal quantidadeAtual) {
}
