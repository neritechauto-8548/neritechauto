package com.neritech.saas.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/** Validates isolation before datasource creation and Flyway can connect to any database. */
public final class EnvironmentConfigurationGuard implements EnvironmentPostProcessor {
    private static final Set<String> OPERATIONAL_PROFILES = Set.of("dev", "hml", "prd");
    private static final Set<String> FORBIDDEN_PROFILES = Set.of(
            "codex", "cloud", "supabase", "dev-local", "dev-cloud", "prod");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String[] configuredProfiles = environment.getActiveProfiles();
        if (Arrays.stream(configuredProfiles)
                .map(profile -> profile.toLowerCase(Locale.ROOT))
                .anyMatch(FORBIDDEN_PROFILES::contains)) {
            throw invalidConfiguration();
        }
        boolean testProfileActive = Arrays.stream(configuredProfiles)
                .anyMatch(profile -> profile.equalsIgnoreCase("test"));
        Set<String> activeProfiles = Arrays.stream(configuredProfiles)
                .map(profile -> profile.toLowerCase(Locale.ROOT))
                .filter(OPERATIONAL_PROFILES::contains)
                .collect(Collectors.toSet());
        // Unit tests and developer tooling without an operational profile do not connect to application databases.
        if (activeProfiles.isEmpty()) return;
        if (testProfileActive) throw invalidConfiguration();

        String configuredEnvironment = required(environment, "neritech.ambiente.id");
        String expectedProfile = configuredEnvironment;
        if (activeProfiles.size() != 1 || !activeProfiles.contains(expectedProfile)) {
            throw invalidConfiguration();
        }
        String appEnvironment = environment.getProperty("APP_ENV");
        if ((expectedProfile.equals("dev") && !"dev".equals(appEnvironment))
                || (appEnvironment != null && !appEnvironment.equals(expectedProfile))) {
            throw invalidConfiguration();
        }

        requireBase64Bytes(environment, "spring.security.jwt.secret", 32, true);
        requireBase64Bytes(environment, "neritech.backoffice.jwt-secret", 32, true);
        requireBase64Bytes(environment, "neritech.backoffice.mfa-chave-aes", 32, false);
        if (expectedProfile.equals("dev")) {
            requireBase64Bytes(environment, "neritech.criptografia.chave", 32, false);
        }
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
                    || jdbc.getHost() == null || jdbc.getUserInfo() != null
                    || !allowedHosts.contains(jdbc.getHost().toLowerCase(Locale.ROOT))
                    || !databaseName.equals(actualDatabase)) {
                throw invalidConfiguration();
            }
            if (expectedProfile.equals("dev")) {
                String host = jdbc.getHost().toLowerCase(Locale.ROOT);
                Set<String> normalizedAllowedHosts = Arrays.stream(allowedDatabaseHosts.split(","))
                        .map(String::trim).filter(value -> !value.isEmpty())
                        .map(value -> value.toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
                String username = required(environment, "spring.datasource.username");
                String password = required(environment, "spring.datasource.password");
                if (host.equals("127.0.0.1")) {
                    if (jdbc.getPort() != 5434 || !"nerisys".equals(databaseName)
                            || !"nerisys".equals(actualDatabase) || !"postgres".equals(username)
                            || password.isBlank()
                            || !normalizedAllowedHosts.contains(host)
                            || !Set.of("localhost", "127.0.0.1", "::1").containsAll(normalizedAllowedHosts)) {
                        throw invalidConfiguration();
                    }
                } else {
                    Set<String> projectHosts = normalizedAllowedHosts.stream()
                            .filter(value -> value.matches("db\\.[a-z0-9]{20}\\.supabase\\.co"))
                            .collect(Collectors.toSet());
                    String poolerPattern = "[a-z0-9-]+\\.pooler\\.supabase\\.com";
                    if (projectHosts.size() != 1 || normalizedAllowedHosts.size() != 2) {
                        throw invalidConfiguration();
                    }
                    String projectHost = projectHosts.iterator().next();
                    String projectRef = projectHost.substring(3, projectHost.length() - ".supabase.co".length());
                    if (!host.matches(poolerPattern) || !normalizedAllowedHosts.equals(Set.of(host, projectHost))
                            || jdbc.getPort() != 5432 || !"postgres".equals(databaseName)
                            || !"postgres".equals(actualDatabase) || password.isBlank()
                            || !username.endsWith("." + projectRef)
                            || username.indexOf('.') <= 0 || username.indexOf('.') != username.lastIndexOf('.')
                            || !verifiedTls(databaseUrl)) {
                        throw invalidConfiguration();
                    }
                }
            }
        } catch (IllegalArgumentException ex) {
            throw invalidConfiguration();
        }

        String flywayUrl = environment.getProperty("spring.flyway.url", "");
        if (!flywayUrl.isBlank() && (!sameDatabase(databaseUrl, flywayUrl)
                || (expectedProfile.equals("dev")
                    && !isLocalDevDatabase(databaseUrl) && !verifiedTls(flywayUrl)))) {
            throw invalidConfiguration();
        }

        String stripeSecretKey = required(environment, "stripe.api.key");
        boolean isTestKey = stripeSecretKey.startsWith("sk_test_");
        boolean isLiveKey = stripeSecretKey.startsWith("sk_live_");
        if ((expectedProfile.equals("prd") && !isLiveKey)
                || (!expectedProfile.equals("prd") && !isTestKey)) {
            throw invalidConfiguration();
        }
    }

    private static boolean isLocalDevDatabase(String databaseUrl) {
        try {
            URI jdbc = URI.create(databaseUrl.replaceFirst("^jdbc:", ""));
            return "postgresql".equalsIgnoreCase(jdbc.getScheme())
                    && "127.0.0.1".equalsIgnoreCase(jdbc.getHost())
                    && jdbc.getPort() == 5434
                    && "/nerisys".equals(jdbc.getPath());
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static boolean sameDatabase(String first, String second) {
        try {
            URI left = URI.create(first.replaceFirst("^jdbc:", ""));
            URI right = URI.create(second.replaceFirst("^jdbc:", ""));
            return "postgresql".equalsIgnoreCase(left.getScheme())
                    && "postgresql".equalsIgnoreCase(right.getScheme())
                    && left.getHost() != null && right.getHost() != null
                    && left.getUserInfo() == null && right.getUserInfo() == null
                    && left.getHost().equalsIgnoreCase(right.getHost())
                    && left.getPort() == right.getPort()
                    && left.getPath() != null && left.getPath().equals(right.getPath());
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static boolean verifiedTls(String databaseUrl) {
        try {
            URI jdbc = URI.create(databaseUrl.replaceFirst("^jdbc:", ""));
            if (jdbc.getUserInfo() != null || jdbc.getQuery() == null) return false;
            String[] query = jdbc.getQuery().split("&");
            long totalModes = Arrays.stream(query)
                    .map(parameter -> parameter.split("=", 2))
                    .filter(parameter -> parameter.length > 0)
                    .filter(parameter -> URLDecoder.decode(parameter[0], StandardCharsets.UTF_8)
                            .equalsIgnoreCase("sslmode"))
                    .count();
            long verifiedModes = Arrays.stream(query)
                    .map(parameter -> parameter.split("=", 2))
                    .filter(parameter -> parameter.length == 2)
                    .filter(parameter -> URLDecoder.decode(parameter[0], StandardCharsets.UTF_8)
                            .equalsIgnoreCase("sslmode"))
                    .filter(parameter -> URLDecoder.decode(parameter[1], StandardCharsets.UTF_8)
                            .equalsIgnoreCase("verify-full"))
                    .count();
            return totalModes == 1 && verifiedModes == 1;
        } catch (IllegalArgumentException ex) {
            return false;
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
