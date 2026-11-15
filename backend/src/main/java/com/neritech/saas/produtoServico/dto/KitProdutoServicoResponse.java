package com.neritech.saas.produtoServico.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record KitProdutoServicoResponse(Long id, String descricao, BigDecimal acrescimoPercentual,
        Boolean ativo, List<Item> itens, LocalDateTime dataCadastro) {
    public record Item(Long id, String tipoItem, Long itemId, BigDecimal quantidade, BigDecimal acrescimoPercentual) {}
}
