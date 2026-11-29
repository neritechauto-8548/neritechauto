package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeChamadoResumo(long id, long empresaId, String empresa, String solicitanteNome,
        String solicitanteEmail, String assunto, String categoria, String prioridade, String status,
        Long responsavelId, String responsavel, LocalDateTime slaVenceEm, LocalDateTime criadoEm,
        LocalDateTime atualizadoEm) {}
