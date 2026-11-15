package com.neritech.saas.comunicacao.dto;

import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import java.time.LocalDateTime;

public record TemplateEmailCrmResponse(
        Long id,
        PublicoCrmTemplate publico,
        String assunto,
        String conteudo,
        Boolean ativo,
        LocalDateTime dataCadastro,
        LocalDateTime dataAtualizacao) {
}
