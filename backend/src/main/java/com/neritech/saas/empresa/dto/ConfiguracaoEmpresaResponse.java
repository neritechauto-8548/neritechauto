package com.neritech.saas.empresa.dto;

import com.neritech.saas.empresa.domain.enums.RegimeTributario;
import java.time.LocalDateTime;

public record ConfiguracaoEmpresaResponse(
        Long id,
        Long empresaId,
        String empresaNome,
        RegimeTributario regimeTributario,
        String codigoCnaePrincipal,
        LocalDateTime dataCadastro,
        LocalDateTime dataAtualizacao) {
}
