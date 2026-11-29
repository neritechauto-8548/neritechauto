package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeAuditoriaItem(long id, Long administradorId, String administrador,
                                      String acao, String recurso, String recursoId,
                                      String resultado, String justificativa, boolean ipProtegido,
                                      String userAgent, LocalDateTime criadoEm) {}
