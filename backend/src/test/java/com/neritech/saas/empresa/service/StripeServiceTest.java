package com.neritech.saas.empresa.service;

import com.stripe.Stripe;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StripeServiceTest {
    private final String apiKeyAnterior = Stripe.apiKey;

    @AfterEach
    void restaurarChaveGlobal() {
        Stripe.apiKey = apiKeyAnterior;
    }

    @Test
    void rejectsLiveCredentialsWhenTestKeysAreRequired() {
        StripeService service = new StripeService();
        ReflectionTestUtils.setField(service, "apiKey", "sk_live_fixture");
        ReflectionTestUtils.setField(service, "exigirChaveTeste", true);

        assertThat(service.isConfigured()).isFalse();
        assertThat(service.isTestMode()).isFalse();
        assertThatThrownBy(() -> service.requestOptions(null)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void acceptsOnlyTestModeForDevelopmentConfiguration() {
        StripeService service = new StripeService();
        ReflectionTestUtils.setField(service, "apiKey", "sk_test_fixture");
        ReflectionTestUtils.setField(service, "exigirChaveTeste", true);

        assertThat(service.isConfigured()).isTrue();
        assertThat(service.isTestMode()).isTrue();
        assertThat(service.requestOptions("fixture-idempotency-key").getIdempotencyKey())
                .isEqualTo("fixture-idempotency-key");
    }
}
