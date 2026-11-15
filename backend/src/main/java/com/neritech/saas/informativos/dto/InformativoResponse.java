package com.neritech.saas.informativos.dto;

import java.time.LocalDate;
import java.util.List;

public record InformativoResponse(
        Long id, LocalDate data, Long criadorId, String criadorNome,
        Long responsavelId, String responsavelNome, String mensagem,
        List<Destinatario> destinatarios) {
    public record Destinatario(Long usuarioId, String usuarioNome, Long grupoId, String grupoNome) {}
}
