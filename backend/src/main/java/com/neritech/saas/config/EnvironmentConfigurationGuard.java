package com.neritech.saas.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/** Validates isolation before datasource creation and Flyway can connect to any database. */
public final class EnvironmentConfigurationGuard implements EnvironmentPostProcessor {
    private static final Set<String> OPERATIONAL_PROFILES = Set.of("dev", "hml", "prod");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        Set<String> activeProfiles = Arrays.stream(environment.getActiveProfiles())
                .map(profile -> profile.toLowerCase(Locale.ROOT))
                .filter(OPERATIONAL_PROFILES::contains)
                .collect(Collectors.toSet());
        // Unit tests and developer tooling without an operational profile do not connect to application databases.
        if (activeProfiles.isEmpty()) return;

        String configuredEnvironment = required(environment, "neritech.ambiente.id");
        String expectedProfile = configuredEnvironment.equals("prd") ? "prod" : configuredEnvironment;
        if (activeProfiles.size() != 1 || !activeProfiles.contains(expectedProfile)) {
            throw invalidConfiguration();
        }

        requireBase64Bytes(environment, "spring.security.jwt.secret", 32, true);
        requireBase64Bytes(environment, "neritech.backoffice.jwt-secret", 32, true);
        requireBase64Bytes(environment, "neritech.backoffice.mfa-chave-aes", 32, false);
        if (required(environment, "neritech.backoffice.audit-hmac-chave").getBytes(StandardCharsets.UTF_8).length < 32
                || required(environment, "neritech.identidade.hmac-chave").getBytes(StandardCharsets.UTF_8).length < 32) {
            throw invalidConfiguration();
        }
        requireBase64Bytes(environment, "neritech.identidade.chave-aes", 32, false);

        String databaseName = required(environment, "neritech.ambiente.database-name");
        String allowedDatabaseHosts = required(environment, "neritech.ambiente.database-hosts");
        String databaseUrl = required(environment, "spring.datasource.url");
        try {
            URI jdbc = URI.create(databaseUrl.replaceFirst("^jdbc:", ""));
            String actualDatabase = jdbc.getPath() == null ? "" : jdbc.getPath().replaceFirst("^/", "");
            Set<String> allowedHosts = Arrays.stream(allowedDatabaseHosts.split(","))
                    .map(String::trim)
                    .filter(host -> !host.isEmpty())
                    .map(host -> host.toLowerCase(Locale.ROOT))
                    .collect(Collectors.toSet());
            if (!"postgresql".equalsIgnoreCase(jdbc.getScheme())
                    || jdbc.getHost() == null
                    || !allowedHosts.contains(jdbc.getHost().toLowerCase(Locale.ROOT))
                    || !databaseName.equals(actualDatabase)) {
                throw invalidConfiguration();
            }
        } catch (IllegalArgumentException ex) {
            throw invalidConfiguration();
        }

        String stripeSecretKey = required(environment, "stripe.api.key");
        boolean isTestKey = stripeSecretKey.startsWith("sk_test_");
        boolean isLiveKey = stripeSecretKey.startsWith("sk_live_");
        if ((expectedProfile.equals("prod") && !isLiveKey)
                || (!expectedProfile.equals("prod") && !isTestKey)) {
            throw invalidConfiguration();
        }
    }

    private static String required(ConfigurableEnvironment environment, String property) {
        String value = environment.getProperty(property);
        if (value == null || value.isBlank()) throw invalidConfiguration();
        return value;
    }

    private static void requireBase64Bytes(ConfigurableEnvironment environment, String property,
                                           int expectedBytes, boolean atLeast) {
        try {
            int bytes = Base64.getDecoder().decode(required(environment, property)).length;
            if (atLeast ? bytes < expectedBytes : bytes != expectedBytes) throw invalidConfiguration();
        } catch (IllegalArgumentException ex) {
            throw invalidConfiguration();
        }
    }

    private static IllegalStateException invalidConfiguration() {
        // Deliberately excludes property values, database URLs and credentials from diagnostics.
        return new IllegalStateException("Configuração incompatível entre perfil, banco de dados e integrações do ambiente.");
    }
}
