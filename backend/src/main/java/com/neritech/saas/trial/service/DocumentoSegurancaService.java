package com.neritech.saas.trial.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;

@Service
public class DocumentoSegurancaService {
    private static final SecureRandom RANDOM = new SecureRandom();

    @Value("${neritech.identidade.hmac-chave:}") private String hmacSecret;
    @Value("${neritech.identidade.chave-aes:}") private String aesSecret;

    public boolean isConfigured() {
        try {
            return hmacSecret != null && hmacSecret.getBytes(StandardCharsets.UTF_8).length >= 32
                    && Base64.getDecoder().decode(aesSecret).length == 32;
        } catch (RuntimeException e) { return false; }
    }

    public String hmac(String tipoDocumento, String normalizado) {
        if (hmacSecret == null || hmacSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw indisponivel();
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hmacSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal((tipoDocumento + ":" + normalizado)
                    .getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw indisponivel();
        }
    }

    public String cifrar(String valor) {
        byte[] chave = chaveAes();
        byte[] nonce = new byte[12];
        RANDOM.nextBytes(nonce);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(chave, "AES"), new GCMParameterSpec(128, nonce));
            byte[] encrypted = cipher.doFinal(valor.getBytes(StandardCharsets.UTF_8));
            byte[] combined = Arrays.copyOf(nonce, nonce.length + encrypted.length);
            System.arraycopy(encrypted, 0, combined, nonce.length, encrypted.length);
            return Base64.getEncoder().encodeToString(combined);
        } catch (Exception e) {
            throw indisponivel();
        } finally {
            Arrays.fill(chave, (byte) 0);
        }
    }

    public String decifrar(String valor) {
        byte[] chave = chaveAes();
        try {
            byte[] combined = Base64.getDecoder().decode(valor);
            if (combined.length < 29) throw new IllegalArgumentException();
            byte[] nonce = Arrays.copyOfRange(combined, 0, 12);
            byte[] encrypted = Arrays.copyOfRange(combined, 12, combined.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(chave, "AES"), new GCMParameterSpec(128, nonce));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Cadastro indisponível: não foi possível proteger os dados de identidade.");
        } finally {
            Arrays.fill(chave, (byte) 0);
        }
    }

    private byte[] chaveAes() {
        try {
            byte[] chave = Base64.getDecoder().decode(aesSecret == null ? "" : aesSecret);
            if (chave.length != 32) throw new IllegalArgumentException();
            return chave;
        } catch (RuntimeException e) {
            throw indisponivel();
        }
    }

    private ResponseStatusException indisponivel() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Cadastro indisponível até configurar proteção de identidade.");
    }
}
