package com.neritech.saas.util;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DocumentoValidatorTest {

    @Test
    void validaCpfComMascaraERejeitaDigitoRepetidoOuEntradaMalformada() {
        assertTrue(DocumentoValidator.isValidCpf("529.982.247-25"));
        assertFalse(DocumentoValidator.isValidCpf("529.982.247-26"));
        assertFalse(DocumentoValidator.isValidCpf("111.111.111-11"));
        assertFalse(DocumentoValidator.isValidCpf("529x982x247-25"));
        assertFalse(DocumentoValidator.isValidCpf("529.982"));
    }

    @Test
    void validaCnpjNumericoEAlfanumericoERejeitaDvBaseRepetidaOuEntradaMalformada() {
        String numerico = "11222333000181";
        String alfanumerico = cnpjComDv("AB12CD34EF56");

        assertTrue(DocumentoValidator.isValidCnpj("11.222.333/0001-81"));
        assertTrue(DocumentoValidator.isValidCnpj(formatarCnpj(alfanumerico)));
        assertFalse(DocumentoValidator.isValidCnpj(numerico.substring(0, 13) + "9"));
        assertFalse(DocumentoValidator.isValidCnpj("00000000000000"));
        assertFalse(DocumentoValidator.isValidCnpj("AB12@D34EF5600"));
        assertFalse(DocumentoValidator.isValidCnpj("AB12CD34EF5"));
    }

    private static String formatarCnpj(String valor) {
        return valor.substring(0, 2) + "." + valor.substring(2, 5) + "."
                + valor.substring(5, 8) + "/" + valor.substring(8, 12) + "-" + valor.substring(12);
    }

    private static String cnpjComDv(String base) {
        int d1 = digitoCnpj(base, new int[]{5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2});
        int d2 = digitoCnpj(base + d1, new int[]{6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2});
        return base + d1 + d2;
    }

    private static int digitoCnpj(String base, int[] pesos) {
        int soma = 0;
        for (int i = 0; i < base.length(); i++) {
            char caractere = base.charAt(i);
            int valor = Character.isDigit(caractere) ? Character.getNumericValue(caractere) : caractere - 48;
            soma += valor * pesos[i];
        }
        int digito = 11 - soma % 11;
        return digito >= 10 ? 0 : digito;
    }
}
