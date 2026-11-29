package com.neritech.saas.empresa.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.neritech.saas.empresa.domain.enums.RegimeTributario;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = true)
public record ConfiguracaoEmpresaRequest(
        @NotNull(message = "A empresa e obrigatoria") Long empresaId,
        RegimeTributario regimeTributario,
        @Size(max = 10, message = "O codigo CNAE principal deve ter no maximo 10 caracteres") String codigoCnaePrincipal) {
}
