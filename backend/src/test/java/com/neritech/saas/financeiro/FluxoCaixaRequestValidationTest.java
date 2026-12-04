package com.neritech.saas.financeiro;

import com.neritech.saas.financeiro.domain.enums.TipoMovimentacao;
import com.neritech.saas.financeiro.dto.FluxoCaixaRequest;
import com.neritech.saas.financeiro.dto.ReciboEmBrancoRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertTrue;

class FluxoCaixaRequestValidationTest {
    private static jakarta.validation.ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void iniciarValidador() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void fecharValidador() {
        factory.close();
    }

    @ParameterizedTest(name = "rejeita {0} acima do limite ou da precisão declarada")
    @MethodSource("camposFinanceirosInvalidos")
    void validaLimitesDoLancamento(String campo, FluxoCaixaRequest request) {
        Set<ConstraintViolation<FluxoCaixaRequest>> violations = validator.validate(request);
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals(campo)),
                () -> "Esperava violação em " + campo + ", violações observadas: " + violations);
    }

    @ParameterizedTest(name = "rejeita {0} acima do limite declarado")
    @MethodSource("camposReciboInvalidos")
    void validaLimitesDoRecibo(String campo, ReciboEmBrancoRequest request) {
        Set<ConstraintViolation<ReciboEmBrancoRequest>> violations = validator.validate(request);
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals(campo)),
                () -> "Esperava violação em " + campo + ", violações observadas: " + violations);
    }

    @ParameterizedTest(name = "rejeita {0} acima da precisão declarada")
    @MethodSource("valoresReciboInvalidos")
    void validaPrecisaoDosValoresDoRecibo(String campo, ReciboEmBrancoRequest request) {
        Set<ConstraintViolation<ReciboEmBrancoRequest>> violations = validator.validate(request);
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals(campo)),
                () -> "Esperava violação em " + campo + ", violações observadas: " + violations);
    }

    private static Stream<org.junit.jupiter.params.provider.Arguments> camposFinanceirosInvalidos() {
        return Stream.of(
                org.junit.jupiter.params.provider.Arguments.of("descricao", movimento("x".repeat(501), new BigDecimal("1.00"), null, null, BigDecimal.ZERO)),
                org.junit.jupiter.params.provider.Arguments.of("valor", movimento("QA", new BigDecimal("10000000000.00"), null, null, BigDecimal.ZERO)),
                org.junit.jupiter.params.provider.Arguments.of("valor", movimento("QA", new BigDecimal("1.001"), null, null, BigDecimal.ZERO)),
                org.junit.jupiter.params.provider.Arguments.of("tarifa", movimento("QA", new BigDecimal("1.00"), null, null, new BigDecimal("-0.01"))),
                org.junit.jupiter.params.provider.Arguments.of("documentoNumero", movimento("QA", new BigDecimal("1.00"), "D".repeat(51), null, BigDecimal.ZERO)),
                org.junit.jupiter.params.provider.Arguments.of("observacoes", movimento("QA", new BigDecimal("1.00"), null, "O".repeat(2001), BigDecimal.ZERO)));
    }

    private static Stream<org.junit.jupiter.params.provider.Arguments> camposReciboInvalidos() {
        return Stream.of(
                org.junit.jupiter.params.provider.Arguments.of("pagador", recibo("pagador", "P".repeat(161))),
                org.junit.jupiter.params.provider.Arguments.of("documentoPagador", recibo("documentoPagador", "1".repeat(19))),
                org.junit.jupiter.params.provider.Arguments.of("recebedor", recibo("recebedor", "R".repeat(161))),
                org.junit.jupiter.params.provider.Arguments.of("documentoRecebedor", recibo("documentoRecebedor", "1".repeat(19))),
                org.junit.jupiter.params.provider.Arguments.of("numeroRecibo", recibo("numeroRecibo", "N".repeat(41))),
                org.junit.jupiter.params.provider.Arguments.of("ajusteLabel", recibo("ajusteLabel", "A".repeat(51))),
                org.junit.jupiter.params.provider.Arguments.of("referente", recibo("referente", "R".repeat(256))),
                org.junit.jupiter.params.provider.Arguments.of("identificadoPor", recibo("identificadoPor", "I".repeat(161))),
                org.junit.jupiter.params.provider.Arguments.of("planoContas", recibo("planoContas", "P".repeat(161))),
                org.junit.jupiter.params.provider.Arguments.of("natureza", recibo("natureza", "N".repeat(101))),
                org.junit.jupiter.params.provider.Arguments.of("tipoDocumento", recibo("tipoDocumento", "T".repeat(101))),
                org.junit.jupiter.params.provider.Arguments.of("conta", recibo("conta", "C".repeat(161))),
                org.junit.jupiter.params.provider.Arguments.of("assinatura", recibo("assinatura", "A".repeat(161))));
    }

    private static Stream<org.junit.jupiter.params.provider.Arguments> valoresReciboInvalidos() {
        return Stream.of(
                org.junit.jupiter.params.provider.Arguments.of("valorBruto", reciboComValor("valorBruto", new BigDecimal("10000000000.00"))),
                org.junit.jupiter.params.provider.Arguments.of("valorBruto", reciboComValor("valorBruto", new BigDecimal("1.001"))),
                org.junit.jupiter.params.provider.Arguments.of("ajusteValor", reciboComValor("ajusteValor", new BigDecimal("10000000000.00"))),
                org.junit.jupiter.params.provider.Arguments.of("ajusteValor", reciboComValor("ajusteValor", new BigDecimal("1.001"))),
                org.junit.jupiter.params.provider.Arguments.of("totalRecebido", reciboComValor("totalRecebido", new BigDecimal("10000000000.00"))),
                org.junit.jupiter.params.provider.Arguments.of("totalRecebido", reciboComValor("totalRecebido", new BigDecimal("1.001"))));
    }

    private static FluxoCaixaRequest movimento(String descricao, BigDecimal valor, String documento, String observacoes, BigDecimal tarifa) {
        return new FluxoCaixaRequest(LocalDate.now(), descricao, TipoMovimentacao.ENTRADA, valor,
                null, null, null, null, null, null, observacoes, null, "FINANCEIRO", documento,
                tarifa, null, null, null, null, null);
    }

    private static ReciboEmBrancoRequest recibo(String campo, String valor) {
        return new ReciboEmBrancoRequest(
                "pagador".equals(campo) ? valor : null,
                "documentoPagador".equals(campo) ? valor : null,
                "recebedor".equals(campo) ? valor : null,
                "documentoRecebedor".equals(campo) ? valor : null,
                "numeroRecibo".equals(campo) ? valor : null,
                null, null,
                "ajusteLabel".equals(campo) ? valor : null,
                null, null,
                "referente".equals(campo) ? valor : null,
                "identificadoPor".equals(campo) ? valor : null,
                "planoContas".equals(campo) ? valor : null,
                "natureza".equals(campo) ? valor : null,
                "tipoDocumento".equals(campo) ? valor : null,
                "conta".equals(campo) ? valor : null,
                "assinatura".equals(campo) ? valor : null);
    }

    private static ReciboEmBrancoRequest reciboComValor(String campo, BigDecimal valor) {
        return new ReciboEmBrancoRequest(null, null, null, null, null, null,
                "valorBruto".equals(campo) ? valor : null, null,
                "ajusteValor".equals(campo) ? valor : null,
                "totalRecebido".equals(campo) ? valor : null,
                null, null, null, null, null, null, null);
    }
}
