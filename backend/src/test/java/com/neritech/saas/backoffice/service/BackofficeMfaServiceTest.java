package com.neritech.saas.backoffice.service;

import org.junit.jupiter.api.Test;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BackofficeMfaServiceTest {
    @Test
    void autenticaCodigoTotpERecusaCodigoInvalido() throws Exception {
        String chave = Base64.getEncoder().encodeToString(new byte[32]);
        BackofficeMfaService service = new BackofficeMfaService(chave);
        String segredoBase32 = "JBSWY3DPEHPK3PXP";
        String protegido = service.cifrar(segredoBase32);
        String codigo = codigoAtual(segredoBase32);

        assertTrue(service.validar(protegido, codigo));
        assertFalse(service.validar(protegido, "000000".equals(codigo) ? "000001" : "000000"));
        assertFalse(service.validar(protegido, "abc123"));
    }

    private String codigoAtual(String segredo) throws Exception {
        byte[] key = base32(segredo);
        long timeStep = Instant.now().getEpochSecond() / 30;
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(key, "HmacSHA1"));
        byte[] hash = mac.doFinal(ByteBuffer.allocate(Long.BYTES).putLong(timeStep).array());
        int offset = hash[hash.length - 1] & 0x0f;
        int binary = ((hash[offset] & 0x7f) << 24) | ((hash[offset + 1] & 0xff) << 16)
                | ((hash[offset + 2] & 0xff) << 8) | (hash[offset + 3] & 0xff);
        return String.format("%06d", binary % 1_000_000);
    }

    private byte[] base32(String input) {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        byte[] bytes = new byte[input.length() * 5 / 8];
        int buffer = 0, bits = 0, index = 0;
        for (char character : input.toCharArray()) {
            buffer = (buffer << 5) | alphabet.indexOf(character);
            bits += 5;
            if (bits >= 8) { bytes[index++] = (byte) (buffer >> (bits - 8)); bits -= 8; }
        }
        return bytes;
    }
}
