package com.neritech.saas.trial.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

/** Adaptador HTTP simples para gateway SMS configurado pela operação, sem fornecedor embutido. */
@Service
public class SmsCodigoService {
    private final RestTemplate http = new RestTemplate();
    @Value("${neritech.sms.gateway-url:}") private String gatewayUrl;
    @Value("${neritech.sms.gateway-token:}") private String gatewayToken;

    public boolean isConfigured() {
        return gatewayUrl != null && gatewayToken != null && !gatewayUrl.isBlank() && !gatewayToken.isBlank();
    }

    public void enviar(String telefone, String codigo) {
        if (!isConfigured()) throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "Verificação por celular indisponível.");
        validarUrl();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(gatewayToken);
        var body = java.util.Map.of("to", telefone,
                "message", "NERITECH AUTO: seu código de verificação é " + codigo + ". Ele expira em 15 minutos.");
        http.postForEntity(gatewayUrl, new HttpEntity<>(body, headers), Void.class);
    }

    private void validarUrl() {
        try {
            java.net.URI uri = java.net.URI.create(gatewayUrl);
            boolean local = "http".equalsIgnoreCase(uri.getScheme())
                    && ("localhost".equalsIgnoreCase(uri.getHost()) || "127.0.0.1".equals(uri.getHost()));
            if (!("https".equalsIgnoreCase(uri.getScheme()) || local) || uri.getHost() == null
                    || uri.getRawUserInfo() != null) throw new IllegalArgumentException();
        } catch (RuntimeException e) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "Gateway SMS não configurado com segurança.");
        }
    }
}
