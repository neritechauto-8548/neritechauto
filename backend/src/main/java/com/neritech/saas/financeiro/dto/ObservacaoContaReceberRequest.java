package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.NotBlank;

public record ObservacaoContaReceberRequest(@NotBlank String texto) {}
