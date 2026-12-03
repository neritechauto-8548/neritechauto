package com.neritech.saas.produtoServico.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import org.junit.jupiter.api.function.Executable;

class CompraControllerTenantTest {
    private final CompraController controller = new CompraController(null);

    @BeforeEach
    void setAuthenticatedTenant() {
        TenantContext.setCurrentTenant(8L);
    }

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    void everyCompanyScopedEndpointRejectsAnEmpresaOutsideTheAuthenticatedTenant() {
        LocalDate today = LocalDate.now();
        CompraController.CompraRequest compra = new CompraController.CompraRequest(
                9L, 1L, "DOC-1", null, null, null, today, today, null, null, null, null, null, null,
                null, null, null, null, null, null, null, null, null, null);
        CompraController.ItemCompraRequest item = new CompraController.ItemCompraRequest(
                1L, BigDecimal.ONE, BigDecimal.ONE, null, null, null, null, null, null);
        CompraController.FinanceiroCompraRequest financeiro = new CompraController.FinanceiroCompraRequest(
                1L, null, today, 1, 30, List.of());
        MockMultipartFile xml = new MockMultipartFile("arquivo", "nota.xml", "application/xml", "<nfe/>".getBytes());

        assertAll(
                () -> rejeitaOutraEmpresa(() -> controller.criar(compra)),
                () -> rejeitaOutraEmpresa(() -> controller.listar(9L, null, null, null, null, null, null, null, null, null)),
                () -> rejeitaOutraEmpresa(() -> controller.listarInsumos(9L, null)),
                () -> rejeitaOutraEmpresa(() -> controller.importarXml(9L, xml)),
                () -> rejeitaOutraEmpresa(() -> controller.obter(1L, 9L)),
                () -> rejeitaOutraEmpresa(() -> controller.adicionarItem(1L, 9L, item)),
                () -> rejeitaOutraEmpresa(() -> controller.removerItem(1L, 1L, 9L)),
                () -> rejeitaOutraEmpresa(() -> controller.autorizar(1L, 9L, new CompraController.AutorizacaoCompraRequest(false))),
                () -> rejeitaOutraEmpresa(() -> controller.obterFinanceiro(1L, 9L)),
                () -> rejeitaOutraEmpresa(() -> controller.gerarFinanceiro(1L, 9L, financeiro)),
                () -> rejeitaOutraEmpresa(() -> controller.remover(1L, 9L))
        );
    }

    private static void rejeitaOutraEmpresa(Executable endpoint) throws Throwable {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class, endpoint);
        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }
}
