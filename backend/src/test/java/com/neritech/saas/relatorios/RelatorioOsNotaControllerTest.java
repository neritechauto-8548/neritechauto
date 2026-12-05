package com.neritech.saas.relatorios;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.neritech.saas.relatorios.controller.RelatorioOsNotaController;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class RelatorioOsNotaControllerTest {
    private final RelatorioOsNotaController controller = new RelatorioOsNotaController(null, null, null);

    @Test
    void rejeitaNfseEnquantoDominioNaoPossuiFonteFiscalPersistida() {
        assertThatThrownBy(() -> controller.consultar(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31), "ENTRADA",
                List.of("FECHADAS"), List.of("AUTORIZADA"), List.of("NFSE"), false, false))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("NFS-e")
                .hasMessageContaining("fonte fiscal persistida");
    }

    @Test
    void rejeitaEstadosFiscaisAusentesDoDominio() {
        for (String estadoAusente : List.of("EM_CANCELAMENTO", "SUBSTITUIDA")) {
            assertThatThrownBy(() -> controller.consultar(
                    LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31), "ENTRADA",
                    List.of("FECHADAS"), List.of(estadoAusente), List.of("NFE"), false, false))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("inválido");
        }
    }

    @Test
    void limitaPeriodoAteDozeMesesInclusivos() {
        assertThatThrownBy(() -> controller.consultar(
                LocalDate.of(2026, 1, 1), LocalDate.of(2027, 1, 1), "ENTRADA",
                List.of("FECHADAS"), List.of(), List.of(), false, false))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("até 12 meses");
    }

    @Test
    void exigeSituacaoDaOrdemDeServico() {
        assertThatThrownBy(() -> controller.consultar(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31), "ENTRADA",
                List.of(), List.of(), List.of(), false, false))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Selecione ao menos uma situação da O.S.");
    }
}
