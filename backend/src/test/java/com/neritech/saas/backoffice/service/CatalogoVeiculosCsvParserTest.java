package com.neritech.saas.backoffice.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

class CatalogoVeiculosCsvParserTest {
    private final CatalogoVeiculosCsvParser parser = new CatalogoVeiculosCsvParser();
    private static final String HEADER = String.join(",", CatalogoVeiculosCsvParser.CABECALHO);

    @Test
    void validaUtf8EColunasObrigatoriasELeAspasCsv() {
        String csv = HEADER + "\r\n" + "carros,Carros,fiat,Fiat,uno,\"Uno, Mille\",,,,,ano-2020,,Uno,2020,,";

        var linhas = parser.parse(csv.getBytes(StandardCharsets.UTF_8));

        assertEquals(1, linhas.size());
        assertEquals("Uno, Mille", linhas.get(0).valores()[5]);
        assertEquals(2, linhas.get(0).numero());
    }

    @Test
    void aceitaDelimitadorPontoEVirgulaDoCsvRegional() {
        String cabecalho = String.join(";", CatalogoVeiculosCsvParser.CABECALHO);
        String[] valores = {"carros", "Carros", "fiat", "Fiat", "uno", "Uno", "", "", "", "", "ano-2020", "", "Uno", "2020", "", ""};
        String csv = cabecalho + "\n" + String.join(";", valores);

        assertEquals(1, parser.parse(csv.getBytes(StandardCharsets.UTF_8)).size());
    }

    @Test
    void rejeitaCabecalhoInesperadoSemProcessarRegistros() {
        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> parser.parse("marca,modelo\nFiat,Uno".getBytes(StandardCharsets.UTF_8)));

        assertEquals(BAD_REQUEST, erro.getStatusCode());
    }

    @Test
    void rejeitaPrecoSemCompetenciaECompetenciaQueNaoComecaNoMes() {
        String csvSemCompetencia = HEADER + "\ncarros,Carros,fiat,Fiat,uno,Uno,,,,,ano-2020,,Uno,2020,,99.90";
        String csvComCompetenciaInvalida = HEADER + "\ncarros,Carros,fiat,Fiat,uno,Uno,,,,,ano-2020,,Uno,2020,2026-11-29,99.90";

        assertEquals(BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> parser.parse(csvSemCompetencia.getBytes(StandardCharsets.UTF_8))).getStatusCode());
        assertEquals(BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> parser.parse(csvComCompetenciaInvalida.getBytes(StandardCharsets.UTF_8))).getStatusCode());
    }
}
