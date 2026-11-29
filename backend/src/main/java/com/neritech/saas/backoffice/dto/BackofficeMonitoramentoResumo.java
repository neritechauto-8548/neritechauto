package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;
import java.util.List;

public record BackofficeMonitoramentoResumo(List<Componente> componentes, WebhooksStripe webhooksStripe,
        FilaSuporte filaSuporte) {
    public record Componente(String codigo, String nome, String estado, String verificacao, String detalhe) {}
    public record WebhooksStripe(long recebidos, long processando, long falhas, LocalDateTime ultimoRecebidoEm,
            String estado, boolean disponivel) {}
    public record FilaSuporte(long emAberto, long slaVencido, boolean disponivel) {}
}
