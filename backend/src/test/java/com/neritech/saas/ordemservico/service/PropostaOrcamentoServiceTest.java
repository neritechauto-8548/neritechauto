package com.neritech.saas.ordemservico.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class PropostaOrcamentoServiceTest {
    @Test
    void instanteDeExpiracaoJaNaoEValido() {
        LocalDateTime limite = LocalDateTime.of(2026, 12, 7, 12, 0, 0);

        assertThat(PropostaOrcamentoService.expiradoNoInstante(limite, limite)).isTrue();
        assertThat(PropostaOrcamentoService.expiradoNoInstante(limite, limite.minusNanos(1))).isFalse();
        assertThat(PropostaOrcamentoService.expiradoNoInstante(limite, limite.plusNanos(1))).isTrue();
        assertThat(PropostaOrcamentoService.expiradoNoInstante(null, limite)).isTrue();
    }
}
