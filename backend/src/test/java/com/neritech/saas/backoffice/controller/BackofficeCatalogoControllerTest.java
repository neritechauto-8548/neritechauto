package com.neritech.saas.backoffice.controller;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import com.neritech.saas.backoffice.service.BackofficeCatalogoFontesService;
import com.neritech.saas.backoffice.service.BackofficeCatalogoImportacoesService;
import com.neritech.saas.backoffice.service.BackofficeCatalogoArquivoService;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

class BackofficeCatalogoControllerTest {
    private final JdbcTemplate banco = mock(JdbcTemplate.class);
    private final BackofficeCatalogoController controller = new BackofficeCatalogoController(
            banco, mock(BackofficeCatalogoFontesService.class), mock(BackofficeCatalogoImportacoesService.class),
            mock(BackofficeCatalogoArquivoService.class));

    @Test
    void rejeitaPaginaNegativaAntesDeConsultarBanco() {
        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> controller.marcas(null, "", -1, 25));

        assertEquals(BAD_REQUEST, erro.getStatusCode());
    }

    @Test
    void rejeitaTamanhoAcimaDoLimiteNasListagens() {
        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> controller.modelos(null, "", 0, 101));

        assertEquals(BAD_REQUEST, erro.getStatusCode());
    }

    @Test
    void rejeitaPesquisaAcimaDoLimite() {
        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> controller.marcas(null, "x".repeat(121), 0, 25));

        assertEquals(BAD_REQUEST, erro.getStatusCode());
    }
}
