package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeUsuarioOficina(long id, long empresaId, String empresa, String nome, String email,
        String login, String grupo, String situacao, long sessoesAtivas, LocalDateTime ultimoAcesso,
        LocalDateTime cadastradoEm) {}
