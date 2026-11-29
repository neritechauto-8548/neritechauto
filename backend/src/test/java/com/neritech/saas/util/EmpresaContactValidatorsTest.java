package com.neritech.saas.util;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class EmpresaContactValidatorsTest {

    @Test
    void normalizaEmailERejeitaSintaxeInvalidaOuMaiorQueLimite() {
        assertEquals("contato@oficina.local", EmailEmpresaValidator.normalizarOpcional(" Contato@Oficina.Local ", 120));
        assertNull(EmailEmpresaValidator.normalizarOpcional(" ", 120));
        assertThrows(IllegalArgumentException.class,
                () -> EmailEmpresaValidator.normalizarOpcional("contato@@oficina.com", 120));
        assertThrows(IllegalArgumentException.class,
                () -> EmailEmpresaValidator.normalizarOpcional("x".repeat(121) + "@oficina.com", 120));
    }

    @Test
    void normalizaTelefoneNacionalEValidaDddEAssinante() {
        assertEquals("85999991010", TelefoneBrasilValidator.normalizar("+55 (85) 99999-1010"));
        assertEquals("8532441010", TelefoneBrasilValidator.normalizar("(85) 3244-1010"));
        assertNull(TelefoneBrasilValidator.normalizar(""));
        assertThrows(IllegalArgumentException.class,
                () -> TelefoneBrasilValidator.normalizar("(00) 99999-1010"));
        assertThrows(IllegalArgumentException.class,
                () -> TelefoneBrasilValidator.normalizar("(85) 1234-5678"));
        assertThrows(IllegalArgumentException.class,
                () -> TelefoneBrasilValidator.normalizar("85abc999991010"));
    }
}
