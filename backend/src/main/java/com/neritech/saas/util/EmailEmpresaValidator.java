package com.neritech.saas.util;

import java.util.Locale;

/** Validação sintática mínima e normalização para e-mails de contato da empresa. */
public final class EmailEmpresaValidator {
    private EmailEmpresaValidator() {}

    /** Retorna null para campo ausente; falha para um valor preenchido inválido. */
    public static String normalizarOpcional(String valor, int tamanhoMaximo) {
        if (valor == null || valor.isBlank()) return null;
        String email = valor.trim();
        if (email.length() > tamanhoMaximo || email.chars().anyMatch(Character::isWhitespace)) {
            throw new IllegalArgumentException("O e-mail informado não é válido.");
        }
        int arroba = email.indexOf('@');
        if (arroba <= 0 || arroba != email.lastIndexOf('@') || arroba == email.length() - 1) {
            throw new IllegalArgumentException("O e-mail informado não é válido.");
        }
        String local = email.substring(0, arroba);
        String dominio = email.substring(arroba + 1);
        if (local.startsWith(".") || local.endsWith(".") || local.contains("..")
                || dominio.startsWith(".") || dominio.endsWith(".") || dominio.contains("..")) {
            throw new IllegalArgumentException("O e-mail informado não é válido.");
        }
        return email.toLowerCase(Locale.ROOT);
    }
}
