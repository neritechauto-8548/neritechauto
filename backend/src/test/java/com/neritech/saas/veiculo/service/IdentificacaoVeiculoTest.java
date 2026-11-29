package com.neritech.saas.veiculo.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class IdentificacaoVeiculoTest {
    @Test void normalizaPlacasBrasileiras() {
        assertThat(IdentificacaoVeiculo.placa(" abc-1234 ")).isEqualTo("ABC1234");
        assertThat(IdentificacaoVeiculo.placa("abc1d23")).isEqualTo("ABC1D23");
        assertThatThrownBy(() -> IdentificacaoVeiculo.placa("ABCD123"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test void aceitaChassiAntigoEVinValido() {
        assertThat(IdentificacaoVeiculo.chassi(" ch12345 ")).isEqualTo("CH12345");
        assertThat(IdentificacaoVeiculo.chassi("9bwzzz377vt004251")).isEqualTo("9BWZZZ377VT004251");
        assertThatThrownBy(() -> IdentificacaoVeiculo.chassi("9BWZZZ3Q7VT004251"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test void validaRenavamEPreservaZerosIniciais() {
        assertThat(IdentificacaoVeiculo.renavam("123456789")).isEqualTo("00123456789");
        assertThat(IdentificacaoVeiculo.renavam("00123456789")).isEqualTo("00123456789");
        assertThat(IdentificacaoVeiculo.renavam("")).isNull();
        assertThatThrownBy(() -> IdentificacaoVeiculo.renavam("00123456788"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
