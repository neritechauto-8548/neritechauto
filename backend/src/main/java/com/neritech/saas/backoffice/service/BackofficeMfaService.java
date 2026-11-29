package com.neritech.saas.backoffice.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;

@Service
public class BackofficeMfaService {
    private static final SecureRandom ALEATORIO = new SecureRandom();
    private final String chaveBase64;

    public BackofficeMfaService(@Value("${neritech.backoffice.mfa-chave-aes:}") String chaveBase64) {
        this.chaveBase64 = chaveBase64;
    }

    public String cifrar(String segredo) {
        byte[] chave = chave();
        byte[] nonce = new byte[12];
        ALEATORIO.nextBytes(nonce);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(chave, "AES"), new GCMParameterSpec(128, nonce));
            byte[] cifrado = cipher.doFinal(segredo.getBytes(StandardCharsets.UTF_8));
            byte[] combinado = Arrays.copyOf(nonce, nonce.length + cifrado.length);
            System.arraycopy(cifrado, 0, combinado, nonce.length, cifrado.length);
            return Base64.getEncoder().encodeToString(combinado);
        } catch (Exception e) {
            throw new IllegalStateException("Não foi possível proteger o segredo de MFA", e);
        } finally {
            Arrays.fill(chave, (byte) 0);
        }
    }

    public boolean validar(String segredoCifrado, String codigo) {
        if (codigo == null || !codigo.matches("[0-9]{6}")) return false;
        String segredo = decifrar(segredoCifrado);
        long passoAtual = Instant.now().getEpochSecond() / 30;
        for (long passo = passoAtual - 1; passo <= passoAtual + 1; passo++) {
            if (codigo.equals(codigoTOTP(segredo, passo))) return true;
        }
        return false;
    }

    public long passoValido(String segredoCifrado, String codigo) {
        if (codigo == null || !codigo.matches("[0-9]{6}")) return -1;
        String segredo = decifrar(segredoCifrado);
        long passoAtual = Instant.now().getEpochSecond() / 30;
        for (long passo = passoAtual - 1; passo <= passoAtual + 1; passo++) {
            if (codigo.equals(codigoTOTP(segredo, passo))) return passo;
        }
        return -1;
    }

    private String decifrar(String valor) {
        byte[] chave = chave();
        try {
            byte[] combinado = Base64.getDecoder().decode(valor);
            if (combinado.length < 29) throw new IllegalArgumentException();
            byte[] nonce = Arrays.copyOfRange(combinado, 0, 12);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(chave, "AES"), new GCMParameterSpec(128, nonce));
            return new String(cipher.doFinal(Arrays.copyOfRange(combinado, 12, combinado.length)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("Não foi possível validar o MFA administrativo", e);
        } finally {
            Arrays.fill(chave, (byte) 0);
        }
    }

    private byte[] chave() {
        try {
            byte[] valor = Base64.getDecoder().decode(chaveBase64 == null ? "" : chaveBase64.trim());
            if (valor.length != 32) throw new IllegalArgumentException();
            return valor;
        } catch (RuntimeException e) {
            throw new IllegalStateException("BACKOFFICE_MFA_AES_KEY deve conter 32 bytes em Base64");
        }
    }

    private String codigoTOTP(String segredo, long passo) {
        try {
            byte[] chave = decodificarBase32(segredo);
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(chave, "HmacSHA1"));
            byte[] hash = mac.doFinal(ByteBuffer.allocate(Long.BYTES).putLong(passo).array());
            int deslocamento = hash[hash.length - 1] & 0x0f;
            int binario = ((hash[deslocamento] & 0x7f) << 24)
                    | ((hash[deslocamento + 1] & 0xff) << 16)
                    | ((hash[deslocamento + 2] & 0xff) << 8)
                    | (hash[deslocamento + 3] & 0xff);
            return String.format("%06d", binario % 1_000_000);
        } catch (Exception e) {
            throw new IllegalStateException("Segredo MFA inválido", e);
        }
    }

    private byte[] decodificarBase32(String texto) {
        String base32 = texto.toUpperCase().replaceAll("[=\\s-]", "");
        String alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        byte[] resultado = new byte[base32.length() * 5 / 8];
        int buffer = 0;
        int bits = 0;
        int indice = 0;
        for (char caractere : base32.toCharArray()) {
            int valor = alfabeto.indexOf(caractere);
            if (valor < 0) throw new IllegalArgumentException("Base32 inválido");
            buffer = (buffer << 5) | valor;
            bits += 5;
            if (bits >= 8) {
                resultado[indice++] = (byte) (buffer >> (bits - 8));
                bits -= 8;
            }
        }
        if (indice < 10) throw new IllegalArgumentException("Segredo TOTP muito curto");
        return resultado;
    }
}
