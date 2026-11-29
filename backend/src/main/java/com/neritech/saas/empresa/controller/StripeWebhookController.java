package com.neritech.saas.empresa.controller;

import com.neritech.saas.empresa.service.StripeWebhookService;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.net.Webhook;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/v1/assinatura/webhook")
@RequiredArgsConstructor
@Slf4j
public class StripeWebhookController {
    private final StripeWebhookService webhookService;

    @Value("${stripe.webhook.secret:}")
    private String endpointSecret;

    @PostMapping
    public ResponseEntity<Void> receber(@RequestBody byte[] payload,
            @RequestHeader(value = "Stripe-Signature", required = false) String assinatura) {
        if (endpointSecret == null || endpointSecret.isBlank()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
        }
        if (assinatura == null || assinatura.isBlank()) {
            return ResponseEntity.badRequest().build();
        }

        final Event event;
        try {
            // O corpo permanece bruto até a verificação da assinatura Stripe.
            String corpo = new String(payload, StandardCharsets.UTF_8);
            event = Webhook.constructEvent(corpo, assinatura, endpointSecret);
        } catch (SignatureVerificationException invalid) {
            return ResponseEntity.badRequest().build();
        } catch (RuntimeException invalidPayload) {
            return ResponseEntity.badRequest().build();
        }

        try {
            webhookService.processar(event);
            return ResponseEntity.ok().build();
        } catch (RuntimeException failure) {
            log.warn("Webhook Stripe será reenviado pelo provedor (tipo={})", event.getType());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
}
