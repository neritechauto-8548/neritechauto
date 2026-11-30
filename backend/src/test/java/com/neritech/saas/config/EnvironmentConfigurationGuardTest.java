package com.neritech.saas.config;

import com.neritech.saas.SaasApplication;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.mock.env.MockEnvironment;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class EnvironmentConfigurationGuardTest {
    private final EnvironmentConfigurationGuard guard = new EnvironmentConfigurationGuard();
    private final SpringApplication application = new SpringApplication(SaasApplication.class);

    @Test
    void aceitaSomenteDevSupabaseComTlsVerificadoEStripeDeTeste() {
        MockEnvironment environment = ambienteDevValido();

        assertDoesNotThrow(() -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaProfileCodexAntesDeAcessarDatasource() {
        MockEnvironment environment = new MockEnvironment().withProperty("spring.profiles.active", "codex");
        environment.setActiveProfiles("codex");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaPostgresLocalNoProfileDev() {
        MockEnvironment environment = ambienteDevValido()
                .withProperty("spring.datasource.url", "jdbc:postgresql://localhost:5432/postgres?sslmode=verify-full");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaConexaoSemValidacaoCompletaDoCertificado() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.datasource.url",
                "jdbc:postgresql://db.testref.supabase.co:5432/postgres?sslmode=require");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaPortaNaoPadraoDoSupabase() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.datasource.url",
                "jdbc:postgresql://db.testref.supabase.co:5433/postgres?sslmode=verify-full");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaCredencialEmbutidaNaUrlJdbc() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.datasource.url",
                "jdbc:postgresql://usuario:senha@db.testref.supabase.co:5432/postgres?sslmode=verify-full");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaSslModeDuplicadoNaUrlJdbc() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.datasource.url",
                "jdbc:postgresql://db.testref.supabase.co:5432/postgres?sslmode=verify-full&sslmode=disable");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaStripeLiveNoProfileDev() {
        MockEnvironment environment = ambienteDevValido().withProperty("stripe.api.key", "sk_live_not-a-real-key");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaFlywayApontandoParaOutroBanco() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.flyway.url",
                "jdbc:postgresql://db.outroref.supabase.co:5432/postgres?sslmode=verify-full");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    private static MockEnvironment ambienteDevValido() {
        String segredoBase64 = Base64.getEncoder().encodeToString(new byte[32]);
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("dev");
        return environment
                .withProperty("spring.profiles.active", "dev")
                .withProperty("neritech.ambiente.id", "dev")
                .withProperty("spring.security.jwt.secret", segredoBase64)
                .withProperty("neritech.backoffice.jwt-secret", segredoBase64)
                .withProperty("neritech.backoffice.mfa-chave-aes", segredoBase64)
                .withProperty("neritech.backoffice.audit-hmac-chave", "a".repeat(32))
                .withProperty("neritech.identidade.hmac-chave", "b".repeat(32))
                .withProperty("neritech.identidade.chave-aes", segredoBase64)
                .withProperty("neritech.ambiente.database-name", "postgres")
                .withProperty("neritech.ambiente.database-hosts", "db.testref.supabase.co")
                .withProperty("spring.datasource.url",
                        "jdbc:postgresql://db.testref.supabase.co:5432/postgres?sslmode=verify-full")
                .withProperty("stripe.api.key", "sk_test_placeholder")
                .withProperty("neritech.platform-admin.email", "qa-admin@neritech.test");
    }
}
