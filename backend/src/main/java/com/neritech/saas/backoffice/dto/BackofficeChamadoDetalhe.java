package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;
import java.util.List;

public record BackofficeChamadoDetalhe(BackofficeChamadoResumo chamado, List<Interacao> interacoes) {
    public record Interacao(long id, Long administradorId, String administrador, String tipo,
            String statusAnterior, String statusNovo, String conteudo, LocalDateTime criadoEm) {}
}
