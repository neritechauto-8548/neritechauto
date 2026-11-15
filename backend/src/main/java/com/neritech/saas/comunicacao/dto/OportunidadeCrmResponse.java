package com.neritech.saas.comunicacao.dto;

import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;

public record OportunidadeCrmResponse(
        PublicoCrmTemplate id,
        String nome,
        String unidade,
        String acao,
        long quantidade) {}
