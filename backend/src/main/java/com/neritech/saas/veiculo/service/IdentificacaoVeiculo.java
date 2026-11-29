package com.neritech.saas.veiculo.service;

import java.util.Locale;
import java.util.regex.Pattern;

final class IdentificacaoVeiculo {
    private static final Pattern PLACA = Pattern.compile("[A-Z]{3}[0-9][A-Z0-9][0-9]{2}");
    private static final Pattern CHASSI_LEGADO = Pattern.compile("[A-Z0-9]{5,16}");
    private static final Pattern VIN = Pattern.compile("[A-HJ-NPR-Z0-9]{17}");
    private static final int[] PESOS_RENAVAM = {3, 2, 9, 8, 7, 6, 5, 4, 3, 2};

    private IdentificacaoVeiculo() {}

    static String placa(String valor) {
        if (valor == null || valor.isBlank()) return null;
        String placa = valor.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
        if (!PLACA.matcher(placa).matches()) {
            throw new IllegalArgumentException("Informe uma placa brasileira válida, como ABC1234 ou ABC1D23.");
        }
        return placa;
    }

    static String chassi(String valor) {
        if (valor == null || valor.isBlank()) return null;
        String chassi = valor.strip().toUpperCase(Locale.ROOT);
        if (!VIN.matcher(chassi).matches() && !CHASSI_LEGADO.matcher(chassi).matches()) {
            throw new IllegalArgumentException("Informe um chassi válido.");
        }
        return chassi;
    }

    static String renavam(String valor) {
        if (valor == null || valor.isBlank()) return null;
        String renavam = valor.strip();
        if (!renavam.matches("(?:[0-9]{9}|[0-9]{11})") || renavam.matches("(.)\\1+")) {
            throw new IllegalArgumentException("Informe um RENAVAM válido.");
        }
        renavam = "0".repeat(11 - renavam.length()) + renavam;
        int soma = 0;
        for (int i = 0; i < PESOS_RENAVAM.length; i++) {
            soma += (renavam.charAt(i) - '0') * PESOS_RENAVAM[i];
        }
        int digito = (11 - soma % 11) % 11;
        if ((digito == 10 ? 0 : digito) != renavam.charAt(10) - '0') {
            throw new IllegalArgumentException("O dígito verificador do RENAVAM é inválido.");
        }
        return renavam;
    }
}
