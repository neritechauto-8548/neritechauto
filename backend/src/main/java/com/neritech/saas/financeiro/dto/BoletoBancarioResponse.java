package com.neritech.saas.financeiro.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record BoletoBancarioResponse(
        Long id, Long empresaId, String empresaNome, Long contaReceberId, Long contaBancariaId,
        String banco, String devedor, String situacao, String codigoParcela, String nossoNumero,
        String numeroDocumento, LocalDate dataEmissao, LocalDate dataVencimento, BigDecimal valor,
        Boolean remessaGerada, LocalDateTime dataRemessa, LocalDateTime dataRetorno,
        LocalDateTime dataSolicitacaoBaixa, String ultimaOcorrencia) {}
