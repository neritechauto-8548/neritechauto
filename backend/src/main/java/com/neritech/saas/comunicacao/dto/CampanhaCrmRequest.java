package com.neritech.saas.comunicacao.dto;

import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import jakarta.validation.constraints.NotNull;

public record CampanhaCrmRequest(
        @NotNull PublicoCrmTemplate publico,
        @NotNull Long templateEmailId) {
}
