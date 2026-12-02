package com.neritech.saas.veiculo.dto;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class VeiculoRequestValidationTest {
    private final ObjectMapper json = new ObjectMapper();
    private ValidatorFactory factory;
    private Validator validator;

    @BeforeEach
    void configurarValidador() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterEach
    void fecharValidador() {
        factory.close();
    }

    @Test
    void aceitaLimitesDeComprimentoERejeitaUmCaractereAcima() {
        Map<String, Integer> limites = new LinkedHashMap<>();
        limites.put("placa", 10);
        limites.put("renavam", 11);
        limites.put("chassi", 17);
        limites.put("numeroMotor", 50);
        limites.put("corExterna", 50);
        limites.put("direcao", 30);
        limites.put("cambio", 30);
        limites.put("geracao", 40);
        limites.put("frota", 80);
        limites.put("tipoVeiculo", 80);
        limites.put("acessorios", 2_000);
        limites.put("nomeMotor", 100);
        limites.put("codigoMotor", 80);
        limites.put("potenciasCv", 180);
        limites.put("linha", 80);
        limites.put("entradaAr", 80);
        limites.put("sistemaFreios", 80);
        limites.put("sistemaTracao", 80);
        limites.put("sistemaInjecao", 80);
        limites.put("configuracaoMotor", 80);
        limites.put("freioDianteiro", 80);
        limites.put("freioTraseiro", 80);
        limites.put("justificativaQuilometragem", 300);

        limites.forEach((campo, maximo) -> {
            assertThat(validator.validate(requisicao(Map.of(campo, "x".repeat(maximo)))))
                    .as("%s aceita %s caracteres", campo, maximo).isEmpty();
            assertThat(validator.validate(requisicao(Map.of(campo, "x".repeat(maximo + 1)))))
                    .as("%s rejeita %s caracteres", campo, maximo + 1)
                    .extracting(violacao -> violacao.getPropertyPath().toString())
                    .contains(campo);
        });

        Map<String, Integer> limitesManuais = Map.of("marca", 100, "modelo", 120, "versaoModelo", 120);
        limitesManuais.forEach((campo, maximo) -> {
            var limiteAceito = dadosManuais(campo, maximo);
            assertThat(validator.validate(limiteAceito))
                    .as("dadosManuais.%s aceita %s caracteres", campo, maximo).isEmpty();
            var limiteExcedido = dadosManuais(campo, maximo + 1);
            assertThat(validator.validate(limiteExcedido))
                    .as("dadosManuais.%s rejeita %s caracteres", campo, maximo + 1)
                    .extracting(violacao -> violacao.getPropertyPath().toString())
                    .contains(campo);
            assertThat(validator.validate(requisicao(Map.of("dadosManuais", limiteExcedido))))
                    .as("VeiculoRequest valida dadosManuais.%s em cascata", campo)
                    .extracting(violacao -> violacao.getPropertyPath().toString())
                    .contains("dadosManuais." + campo);
        });
    }

    @Test
    void validaLimitesNumericosAplicadosAoCadastro() {
        List<Map.Entry<String, Object>> validos = List.of(
                Map.entry("quilometragemAtual", 0),
                Map.entry("quilometragemCadastro", 0),
                Map.entry("proximaRevisaoKm", 0),
                Map.entry("cilindrada", new BigDecimal("99.99")),
                Map.entry("quantidadeValvulas", 0),
                Map.entry("quantidadeValvulas", 99),
                Map.entry("quantidadeCilindros", 0),
                Map.entry("quantidadeCilindros", 99),
                Map.entry("portas", 2),
                Map.entry("portas", 6),
                Map.entry("dadosManuais", dadosManuais("anoFabricacao", 1886)));
        validos.forEach(caso -> assertThat(validator.validate(requisicao(Map.of(caso.getKey(), caso.getValue()))))
                .as("%s aceita o limite %s", caso.getKey(), caso.getValue()).isEmpty());

        List<Map.Entry<String, Object>> invalidos = List.of(
                Map.entry("quilometragemAtual", -1),
                Map.entry("quilometragemCadastro", -1),
                Map.entry("proximaRevisaoKm", -1),
                Map.entry("cilindrada", new BigDecimal("-0.01")),
                Map.entry("cilindrada", new BigDecimal("100")),
                Map.entry("cilindrada", new BigDecimal("1.234")),
                Map.entry("quantidadeValvulas", -1),
                Map.entry("quantidadeValvulas", 100),
                Map.entry("quantidadeCilindros", -1),
                Map.entry("quantidadeCilindros", 100),
                Map.entry("portas", 1),
                Map.entry("portas", 7),
                Map.entry("dadosManuais", dadosManuais("anoModelo", 1885)));
        invalidos.forEach(caso -> assertThat(validator.validate(requisicao(Map.of(caso.getKey(), caso.getValue()))))
                .as("%s rejeita %s", caso.getKey(), caso.getValue()).isNotEmpty());
    }

    private VeiculoRequest requisicao(Map<String, Object> alteracoes) {
        Map<String, Object> corpo = new LinkedHashMap<>();
        corpo.put("clienteId", 1L);
        corpo.put("placa", "ABC1D23");
        corpo.put("dadosManuais", dadosManuais(null, null));
        corpo.putAll(alteracoes);
        return json.convertValue(corpo, VeiculoRequest.class);
    }

    private DadosManuaisVeiculo dadosManuais(String campoAlterado, Object valor) {
        String marca = "Marca QA";
        String modelo = "Modelo QA";
        String versao = "Versão QA";
        Integer anoFabricacao = 2024;
        Integer anoModelo = 2025;
        if ("marca".equals(campoAlterado)) marca = "x".repeat((int) valor);
        if ("modelo".equals(campoAlterado)) modelo = "x".repeat((int) valor);
        if ("versaoModelo".equals(campoAlterado)) versao = "x".repeat((int) valor);
        if ("anoFabricacao".equals(campoAlterado)) anoFabricacao = (Integer) valor;
        if ("anoModelo".equals(campoAlterado)) anoModelo = (Integer) valor;
        return new DadosManuaisVeiculo(marca, modelo, versao, anoFabricacao, anoModelo);
    }
}
