package com.neritech.saas.comunicacao.dto;

import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TemplateEmailCrmRequest(
        @NotNull PublicoCrmTemplate publico,
        @NotBlank @Size(max = 255) String assunto,
        @NotBlank @Size(max = 200000) String conteudo) {
}
