package com.neritech.saas.financeiro.dto;

import java.math.BigDecimal;

public record PrevisaoPagamentoResponse(Long id, Long empresaId, String tipoFavorecido, Long fornecedorId,
        Long funcionarioId, String favorecido, String descricao, String numeroDocumento, Long planoContasId,
        Long tipoDocumentoId, Long centroCustoId, Long contaBancariaId, Integer diaPagamento, BigDecimal valor, boolean ativo) {}
