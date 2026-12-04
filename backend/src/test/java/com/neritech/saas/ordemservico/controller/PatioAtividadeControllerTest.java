package com.neritech.saas.ordemservico.controller;

import com.neritech.saas.ordemservico.domain.enums.NivelCombustivel;
import com.neritech.saas.ordemservico.service.PatioAtividadeService;
import com.neritech.saas.ordemservico.service.PatioMidiaService;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class PatioAtividadeControllerTest {
    @Mock PatioAtividadeService service;
    @Mock PatioMidiaService midias;

    @Test
    void encaminhaQuilometragemECombustivelParaCriacaoComOrdemDeServico() {
        var controller = new PatioAtividadeController(service, midias);
        var request = new PatioAtividadeController.CriarAtividade(
                10L, 20L, 30L, 40L, null, null,
                LocalDateTime.of(2026, 12, 4, 9, 0),
                LocalDateTime.of(2026, 12, 4, 10, 0),
                "Entrada de homologação", true, 12345, NivelCombustivel.TRES_QUARTOS);

        controller.criar(request);

        var forwarded = ArgumentCaptor.forClass(PatioAtividadeService.CriarAtividade.class);
        verify(service).criar(forwarded.capture());
        assertThat(forwarded.getValue().gerarOrdemServico()).isTrue();
        assertThat(forwarded.getValue().quilometragemEntrada()).isEqualTo(12345);
        assertThat(forwarded.getValue().nivelCombustivelEntrada()).isEqualTo(NivelCombustivel.TRES_QUARTOS);
    }
}
