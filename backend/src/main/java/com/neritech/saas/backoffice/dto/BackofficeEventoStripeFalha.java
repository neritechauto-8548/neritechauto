package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeEventoStripeFalha(String eventId, String tipoEvento, String objetoId, int tentativas,
                                          String codigoErro, LocalDateTime recebidoEm) {}
