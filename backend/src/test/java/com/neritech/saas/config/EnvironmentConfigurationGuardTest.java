package com.neritech.saas.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class EnvironmentConfigurationGuardTest {
    @Test
    void acceptsDevWithLoopbackDatabaseAndStripeTestKey() {
        assertDoesNotThrow(() -> validate("dev", "dev", "jdbc:postgresql://localhost:5434/nerisys", "nerisys",
                "localhost,127.0.0.1", "sk_test_dev"));
    }

    @Test
    void acceptsProdProfileWithPrdEnvironmentIdAndStripeLiveKey() {
        assertDoesNotThrow(() -> validate("prod", "prd", "jdbc:postgresql://db-prd:5432/neritechauto_prd",
                "neritechauto_prd", "db-prd", "sk_live_prod"));
    }

    @Test
    void rejectsDatabaseOutsideEnvironmentAllowlist() {
        assertThrows(IllegalStateException.class, () -> validate("dev", "dev",
                "jdbc:postgresql://db-prd:5432/neritechauto_prd", "nerisys", "localhost", "sk_test_dev"));
    }

    @Test
    void rejectsLiveStripeKeyInHomologation() {
        assertThrows(IllegalStateException.class, () -> validate("hml", "hml",
                "jdbc:postgresql://db-hml:5432/neritechauto_hml", "neritechauto_hml", "db-hml", "sk_live_prod"));
    }

    @Test
    void rejectsMismatchedActiveProfileAndEnvironmentId() {
        assertThrows(IllegalStateException.class, () -> validate("hml", "dev",
                "jdbc:postgresql://localhost:5434/nerisys", "nerisys", "localhost", "sk_test_dev"));
    }

    private void validate(String profile, String environmentId, String url, String dbName,
                          String allowedHosts, String stripeKey) {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles(profile);
        environment.getPropertySources().addFirst(new MapPropertySource("test", Map.ofEntries(
                Map.entry("neritech.ambiente.id", environmentId),
                Map.entry("neritech.ambiente.database-name", dbName),
                Map.entry("neritech.ambiente.database-hosts", allowedHosts),
                Map.entry("spring.datasource.url", url),
                Map.entry("spring.security.jwt.secret", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="),
                Map.entry("neritech.backoffice.jwt-secret", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="),
                Map.entry("neritech.backoffice.mfa-chave-aes", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="),
                Map.entry("neritech.backoffice.audit-hmac-chave", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"),
                Map.entry("neritech.identidade.hmac-chave", "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"),
                Map.entry("neritech.identidade.chave-aes", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="),
                Map.entry("stripe.api.key", stripeKey))));
        new EnvironmentConfigurationGuard().postProcessEnvironment((ConfigurableEnvironment) environment,
                new SpringApplication());
    }
}
