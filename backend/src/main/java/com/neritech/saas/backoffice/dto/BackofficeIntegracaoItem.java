package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeIntegracaoItem(String codigo, String nome, String categoria, String estado,
        String evidencias, LocalDateTime validadoEm) {}
