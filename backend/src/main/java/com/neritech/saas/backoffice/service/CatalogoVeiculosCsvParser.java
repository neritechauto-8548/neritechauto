package com.neritech.saas.backoffice.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

final class CatalogoVeiculosCsvParser {
    static final List<String> CABECALHO = List.of("tipo_codigo", "tipo_nome", "marca_codigo", "marca_nome",
            "modelo_codigo", "modelo_nome", "versao_codigo", "versao_nome", "combustivel_codigo",
            "combustivel_nome", "ano_codigo", "codigo_fipe", "descricao", "ano_modelo", "competencia", "preco");
    private static final int MAX_BYTES = 10 * 1024 * 1024;
    private static final int MAX_LINHAS = 50_000;
    private static final Pattern CODIGO = Pattern.compile("[\\p{L}\\p{N}._/-]{1,120}");
    private static final Set<String> OBRIGATORIOS = Set.of("tipo_codigo", "tipo_nome", "marca_codigo", "marca_nome",
            "modelo_codigo", "modelo_nome", "ano_codigo", "descricao", "ano_modelo");

    List<Linha> parse(byte[] arquivo) {
        if (arquivo == null || arquivo.length == 0) throw erro("Selecione um arquivo CSV não vazio.");
        if (arquivo.length > MAX_BYTES) throw erro("O CSV deve ter no máximo 10 MB.");
        String conteudo;
        try {
            conteudo = StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(arquivo)).toString();
        } catch (CharacterCodingException invalido) {
            throw erro("O CSV deve estar codificado em UTF-8.");
        }
        if (conteudo.startsWith("\uFEFF")) conteudo = conteudo.substring(1);
        if (conteudo.indexOf('\u0000') >= 0) throw erro("O arquivo contém caracteres inválidos.");
        char delimitador = detectarDelimitador(conteudo);
        List<List<String>> registros = lerRegistros(conteudo, delimitador);
        if (registros.isEmpty() || !registros.get(0).stream().map(String::trim).toList().equals(CABECALHO)) {
            throw erro("Cabeçalho inválido. Baixe o modelo CSV e mantenha a ordem das colunas.");
        }
        List<Linha> linhas = new ArrayList<>();
        long numero = 1;
        for (int i = 1; i < registros.size(); i++) {
            numero++;
            List<String> campos = registros.get(i);
            if (campos.size() == 1 && campos.get(0).isBlank()) continue;
            if (linhas.size() >= MAX_LINHAS) throw erro("O CSV deve conter no máximo 50.000 registros.");
            if (campos.size() != CABECALHO.size()) throw erro("Linha " + numero + ": quantidade de colunas incorreta.");
            String[] valores = campos.stream().map(String::trim).toArray(String[]::new);
            validarLinha(numero, valores);
            linhas.add(new Linha(numero, valores));
        }
        if (linhas.isEmpty()) throw erro("O CSV não contém registros para importar.");
        return List.copyOf(linhas);
    }

    private void validarLinha(long linha, String[] v) {
        for (int i = 0; i < v.length; i++) {
            if (v[i].length() > limite(i)) throw erro("Linha " + linha + ": a coluna " + CABECALHO.get(i) + " excede o limite de caracteres.");
            if (v[i].indexOf('\n') >= 0 || v[i].indexOf('\r') >= 0) throw erro("Linha " + linha + ": campos não podem conter quebras de linha.");
        }
        for (String campo : OBRIGATORIOS) {
            String valor = v[CABECALHO.indexOf(campo)];
            if (valor.isBlank()) throw erro("Linha " + linha + ": preencha a coluna " + campo + ".");
        }
        for (int indice : new int[]{0, 2, 4, 6, 8, 10}) {
            if (!v[indice].isBlank() && !CODIGO.matcher(v[indice]).matches()) {
                throw erro("Linha " + linha + ": código inválido na coluna " + CABECALHO.get(indice) + ".");
            }
        }
        validarPar(linha, v, 6, 7, "versao");
        validarPar(linha, v, 8, 9, "combustivel");
        if (!v[14].isBlank() || !v[15].isBlank()) {
            if (v[14].isBlank() || v[15].isBlank()) throw erro("Linha " + linha + ": informe competência e preço juntos.");
            try {
                LocalDate competencia = LocalDate.parse(v[14]);
                if (competencia.getDayOfMonth() != 1) throw new DateTimeParseException("competência", v[14], 0);
            } catch (DateTimeParseException ex) {
                throw erro("Linha " + linha + ": competência deve estar no formato AAAA-MM-01.");
            }
            try {
                BigDecimal valor = new BigDecimal(v[15]);
                if (valor.signum() < 0 || valor.scale() > 2 || valor.precision() > 14) throw new NumberFormatException();
            } catch (NumberFormatException ex) {
                throw erro("Linha " + linha + ": preço inválido; use valor não negativo com ponto decimal.");
            }
        }
        try {
            int ano = Integer.parseInt(v[13]);
            if (ano < 1886 || ano > 2200) throw new NumberFormatException();
        } catch (NumberFormatException ex) {
            throw erro("Linha " + linha + ": ano-modelo inválido.");
        }
    }

    private void validarPar(long linha, String[] valores, int indiceCodigo, int indiceNome, String campo) {
        if (valores[indiceCodigo].isBlank() != valores[indiceNome].isBlank()) {
            throw erro("Linha " + linha + ": informe código e nome de " + campo + " juntos.");
        }
    }

    private int limite(int coluna) {
        return switch (coluna) {
            case 0 -> 80; case 1 -> 100; case 2 -> 100; case 3 -> 160; case 4 -> 100; case 5 -> 200;
            case 6 -> 100; case 7 -> 220; case 8 -> 100; case 9 -> 100; case 10 -> 120; case 11 -> 40;
            case 12 -> 240; case 13 -> 4; case 14 -> 10; default -> 20;
        };
    }

    private char detectarDelimitador(String conteudo) {
        int fim = conteudo.indexOf('\n');
        String primeira = fim < 0 ? conteudo : conteudo.substring(0, fim);
        return primeira.indexOf(';') > primeira.indexOf(',') ? ';' : ',';
    }

    private List<List<String>> lerRegistros(String conteudo, char delimitador) {
        List<List<String>> linhas = new ArrayList<>();
        List<String> campos = new ArrayList<>();
        StringBuilder campo = new StringBuilder();
        boolean aspas = false;
        boolean aposAspas = false;
        for (int i = 0; i < conteudo.length(); i++) {
            char caractere = conteudo.charAt(i);
            if (aspas) {
                if (caractere == '"') {
                    if (i + 1 < conteudo.length() && conteudo.charAt(i + 1) == '"') { campo.append('"'); i++; }
                    else { aspas = false; aposAspas = true; }
                } else campo.append(caractere);
                continue;
            }
            if (caractere == '"' && campo.isEmpty() && !aposAspas) { aspas = true; continue; }
            if (caractere == delimitador) { campos.add(campo.toString()); campo.setLength(0); aposAspas = false; continue; }
            if (caractere == '\n' || caractere == '\r') {
                if (caractere == '\r' && i + 1 < conteudo.length() && conteudo.charAt(i + 1) == '\n') i++;
                campos.add(campo.toString()); campo.setLength(0); aposAspas = false;
                linhas.add(List.copyOf(campos)); campos.clear(); continue;
            }
            if (aposAspas && !Character.isWhitespace(caractere)) throw erro("O CSV contém aspas malformadas.");
            if (!aposAspas) campo.append(caractere);
        }
        if (aspas) throw erro("O CSV contém um campo entre aspas sem fechamento.");
        if (!campos.isEmpty() || !campo.isEmpty()) { campos.add(campo.toString()); linhas.add(List.copyOf(campos)); }
        return linhas;
    }

    private ResponseStatusException erro(String mensagem) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
    }

    record Linha(long numero, String[] valores) {}
}
