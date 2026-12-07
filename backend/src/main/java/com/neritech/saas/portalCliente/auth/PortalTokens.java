package com.neritech.saas.portalCliente.auth;

import com.neritech.saas.trial.service.DocumentoSegurancaService;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

@Component
public class PortalTokens {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final DocumentoSegurancaService protecaoIdentidade;

    public PortalTokens(DocumentoSegurancaService protecaoIdentidade) {
        this.protecaoIdentidade = protecaoIdentidade;
    }

    public String gerar() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String digest(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Não foi possível validar a credencial do Portal.");
        }
    }

    public String hmac(String finalidade, String identificadorNormalizado) {
        return protecaoIdentidade.hmac("PORTAL_" + finalidade,
                identificadorNormalizado == null ? "" : identificadorNormalizado);
    }
}
