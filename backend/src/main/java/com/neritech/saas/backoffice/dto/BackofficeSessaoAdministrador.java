package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record BackofficeSessaoAdministrador(UUID id, LocalDateTime criadaEm,
                                             LocalDateTime ultimoUsoEm, LocalDateTime expiraEm,
                                             boolean ativa) {}
