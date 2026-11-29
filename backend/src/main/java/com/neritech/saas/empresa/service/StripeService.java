package com.neritech.saas.empresa.service;

import com.stripe.Stripe;
import com.stripe.net.RequestOptions;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Configuração central do SDK Stripe. Segredos são lidos apenas do ambiente. */
@Service
public class StripeService {
    @Value("${stripe.api.key:}")
    private String apiKey;
    @Value("${stripe.api.require-test-key:${stripe.require-test-key:true}}")
    private boolean exigirChaveTeste;

    @PostConstruct
    void initializeSdk() {
        if (apiKey != null && !apiKey.isBlank() && (!exigirChaveTeste || apiKey.startsWith("sk_test_"))) {
            Stripe.apiKey = apiKey;
        }
    }

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank() && (!exigirChaveTeste || apiKey.startsWith("sk_test_"));
    }

    public boolean isTestMode() {
        return apiKey != null && apiKey.startsWith("sk_test_");
    }

    public RequestOptions requestOptions(String idempotencyKey) {
        if (!isConfigured()) throw new IllegalStateException("Stripe indisponível para este ambiente.");
        RequestOptions.RequestOptionsBuilder builder = RequestOptions.builder().setApiKey(apiKey);
        if (idempotencyKey != null && !idempotencyKey.isBlank()) builder.setIdempotencyKey(idempotencyKey);
        return builder.build();
    }
}
