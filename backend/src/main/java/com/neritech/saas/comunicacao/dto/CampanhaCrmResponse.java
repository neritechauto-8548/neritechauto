package com.neritech.saas.comunicacao.dto;

import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import com.neritech.saas.comunicacao.domain.enums.StatusCampanha;
import java.time.LocalDateTime;

public record CampanhaCrmResponse(
        Long id,
        Long templateEmailId,
        String assunto,
        PublicoCrmTemplate publico,
        String canalEnvio,
        StatusCampanha status,
        Integer destinatarios,
        LocalDateTime criadaEm,
        String criadaPor,
        String conteudoEmail) {
}
