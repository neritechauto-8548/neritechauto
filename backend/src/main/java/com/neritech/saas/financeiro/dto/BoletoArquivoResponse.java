package com.neritech.saas.financeiro.dto;

import java.time.LocalDateTime;

public record BoletoArquivoResponse(Long id, String tipo, String nomeArquivo, Integer quantidadeRegistros,
        String resumo, LocalDateTime dataCadastro) {}
