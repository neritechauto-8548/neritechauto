package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeFeatureFlag(long id, String codigo, String nome, String descricao, boolean habilitada,
                                    int versao, LocalDateTime atualizadoEm) {}
