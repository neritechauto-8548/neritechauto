package com.neritech.saas.informativos.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record InformativoRequest(
        @NotNull LocalDate data,
        @NotNull Long responsavelId,
        @NotBlank @Size(max = 1000) String mensagem,
        List<Long> grupoIds,
        @NotNull @Size(min = 1) List<Long> usuarioIds) {}
