package com.neritech.saas.relatorios.controller;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

class RelatorioVendaDiretaControllerTest {
    private final RelatorioVendaDiretaController controller = new RelatorioVendaDiretaController(
            mock(NamedParameterJdbcTemplate.class), mock(EmpresaRepository.class), mock(JasperRelatorioService.class));

    @Test
    void recusaPeriodoMaiorQueDozeMesesAntesDeConsultarOBanco() {
        assertThatThrownBy(() -> consultar(LocalDate.of(2026, 1, 1), LocalDate.of(2027, 1, 1),
                "AUTORIZACAO", List.of("AUTORIZADA"), List.of()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Informe um período válido de até 12 meses.");
    }

    @ParameterizedTest
    @ValueSource(strings = {"VENDA", "CANCELAMENTO"})
    void recusaReferenciasSemDataPersistida(String referencia) {
        assertThatThrownBy(() -> consultar(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 2),
                referencia, List.of("AUTORIZADA"), List.of()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("não possuem campos próprios persistidos");
    }

    @Test
    void recusaFiltroDeEtiquetaSemVinculoPersistido() {
        assertThatThrownBy(() -> consultar(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 2),
                "AUTORIZACAO", List.of("AUTORIZADA"), List.of(10L)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("não possui vínculo persistido entre etiqueta e venda");
    }

    @Test
    void recusaSituacaoQueNaoPertenceAoDominioDaVendaDireta() {
        assertThatThrownBy(() -> consultar(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 2),
                "AUTORIZACAO", List.of("FINALIZADA"), List.of()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Selecione ao menos uma situação válida.");
    }

    private void consultar(LocalDate inicio, LocalDate fim, String referencia, List<String> situacoes,
            List<Long> etiquetas) {
        controller.consultar(inicio, fim, referencia, "TOTAL_VENDA", situacoes, List.of(), List.of(), etiquetas);
    }
}
