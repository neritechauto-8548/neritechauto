package com.neritech.saas.financeiro.dto;

import java.time.LocalDateTime;

public record ObservacaoContaReceberResponse(Long id, String texto, LocalDateTime dataCadastro) {}
