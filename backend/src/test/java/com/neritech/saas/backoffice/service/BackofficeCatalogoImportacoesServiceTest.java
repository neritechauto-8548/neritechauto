package com.neritech.saas.backoffice.service;

import org.junit.jupiter.api.Test;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

class BackofficeCatalogoImportacoesServiceTest {
    private final JdbcTemplate banco = mock(JdbcTemplate.class);
    private final BackofficeCatalogoImportacoesService service = new BackofficeCatalogoImportacoesService(banco);

    @Test
    void rejeitaPaginaInvalidaAntesDeAcessarBanco() {
        ResponseStatusException erro = assertThrows(ResponseStatusException.class, () -> service.listar(-1, 25));

        assertEquals(BAD_REQUEST, erro.getStatusCode());
    }

    @Test
    void rejeitaTamanhoExcessivoAntesDeAcessarBanco() {
        ResponseStatusException erro = assertThrows(ResponseStatusException.class, () -> service.listarItens(UUID.randomUUID(), 0, 101));

        assertEquals(BAD_REQUEST, erro.getStatusCode());
    }

    @Test
    void retornaNaoEncontradoParaDetalheDeImportacaoInexistente() {
        UUID id = UUID.randomUUID();
        when(banco.queryForObject("select id from catalogo_importacoes where id = ?", UUID.class, id))
                .thenThrow(new EmptyResultDataAccessException(1));

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.listarItens(id, 0, 25));

        assertEquals(NOT_FOUND, erro.getStatusCode());
        verify(banco).queryForObject("select id from catalogo_importacoes where id = ?", UUID.class, id);
    }
}
