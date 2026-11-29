package com.neritech.saas.util;

import java.util.Set;

/** Validação e normalização de números nacionais usados no cadastro da empresa. */
public final class TelefoneBrasilValidator {
    private static final Set<String> DDDS = Set.of(
            "11", "12", "13", "14", "15", "16", "17", "18", "19",
            "21", "22", "24", "27", "28", "31", "32", "33", "34", "35", "37", "38",
            "41", "42", "43", "44", "45", "46", "47", "48", "49", "51", "53", "54", "55",
            "61", "62", "63", "64", "65", "66", "67", "68", "69", "71", "73", "74", "75",
            "77", "79", "81", "82", "83", "84", "85", "86", "87", "88", "89",
            "91", "92", "93", "94", "95", "96", "97", "98", "99");

    private TelefoneBrasilValidator() {}

    /** Retorna apenas DDD+número. Aceita entrada mascarada e prefixo telefônico brasileiro. */
    public static String normalizar(String telefone) {
        if (telefone == null || telefone.isBlank()) return null;
        String entrada = telefone.trim();
        if (!entrada.matches("[+0-9().\\s-]+")) throw new IllegalArgumentException("Telefone contém caracteres inválidos.");

        String digitos = entrada.replaceAll("\\D", "");
        if ((digitos.length() == 12 || digitos.length() == 13) && digitos.startsWith("55")) {
            digitos = digitos.substring(2);
        }
        if (digitos.length() != 10 && digitos.length() != 11) {
            throw new IllegalArgumentException("O telefone deve conter DDD e 8 ou 9 dígitos.");
        }
        if (!DDDS.contains(digitos.substring(0, 2))) {
            throw new IllegalArgumentException("O DDD informado não é válido.");
        }

        String assinante = digitos.substring(2);
        if (assinante.length() == 8 && !assinante.matches("[2-5]\\d{7}")) {
            throw new IllegalArgumentException("O telefone fixo deve começar entre 2 e 5.");
        }
        if (assinante.length() == 9 && !assinante.matches("9\\d{8}")) {
            throw new IllegalArgumentException("O celular deve conter 9 dígitos e começar com 9.");
        }
        return digitos;
    }
}
