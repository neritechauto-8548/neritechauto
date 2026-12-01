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
    void rejeitaAliasProdEmFavorDoProfilePrd() {
        MockEnvironment environment = ambienteDevValido();
        environment.setActiveProfiles("prod");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaMisturaDeTesteComProfileDeAmbiente() {
        MockEnvironment environment = ambienteDevValido();
        environment.setActiveProfiles("dev", "test");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaAppEnvDiferenteDoProfileDev() {
        MockEnvironment environment = ambienteDevValido().withProperty("APP_ENV", "hml");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void aceitaPostgresLocalDoCodexNoProfileDevSemTlsRemoto() {
        MockEnvironment environment = ambienteDevValido()
                .withProperty("neritech.ambiente.database-name", "nerisys")
                .withProperty("neritech.ambiente.database-hosts", "localhost,127.0.0.1,::1")
                .withProperty("spring.datasource.username", "postgres")
                .withProperty("spring.datasource.url", "jdbc:postgresql://127.0.0.1:5434/nerisys")
                .withProperty("spring.flyway.url", "jdbc:postgresql://127.0.0.1:5434/nerisys");

        assertDoesNotThrow(() -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaPostgresLocalForaDaPortaEListaLoopbackEsperadas() {
        MockEnvironment ambientePorta = ambienteDevValido()
                .withProperty("neritech.ambiente.database-name", "nerisys")
                .withProperty("neritech.ambiente.database-hosts", "localhost,127.0.0.1,::1")
                .withProperty("spring.datasource.username", "postgres")
                .withProperty("spring.datasource.url", "jdbc:postgresql://127.0.0.1:5432/nerisys");
        MockEnvironment ambienteHostRemoto = ambienteDevValido()
                .withProperty("neritech.ambiente.database-name", "nerisys")
                .withProperty("neritech.ambiente.database-hosts", "127.0.0.1,db.qgmuonufqtmfpdrounai.supabase.co")
                .withProperty("spring.datasource.username", "postgres")
                .withProperty("spring.datasource.url", "jdbc:postgresql://127.0.0.1:5434/nerisys");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(ambientePorta, application));
        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(ambienteHostRemoto, application));
    }

    @Test
    void rejeitaConexaoSemValidacaoCompletaDoCertificado() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.datasource.url",
                "jdbc:postgresql://aws-1-us-east-2.pooler.supabase.com:5432/postgres?sslmode=require");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaPortaNaoPadraoDoSupabase() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.datasource.url",
                "jdbc:postgresql://aws-1-us-east-2.pooler.supabase.com:5433/postgres?sslmode=verify-full");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaCredencialEmbutidaNaUrlJdbc() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.datasource.url",
                "jdbc:postgresql://usuario:senha@aws-1-us-east-2.pooler.supabase.com:5432/postgres?sslmode=verify-full");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaSslModeDuplicadoNaUrlJdbc() {
        MockEnvironment environment = ambienteDevValido().withProperty("spring.datasource.url",
                "jdbc:postgresql://aws-1-us-east-2.pooler.supabase.com:5432/postgres?sslmode=verify-full&sslmode=disable");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaStripeLiveNoProfileDev() {
        MockEnvironment environment = ambienteDevValido().withProperty("stripe.api.key", "sk_live_not-a-real-key");

        assertThrows(IllegalStateException.class, () -> guard.postProcessEnvironment(environment, application));
    }

    @Test
    void rejeitaRoleSemReferenciaDoProjetoSupabase() {
        MockEnvironment environment = ambienteDevValido()
                .withProperty("spring.datasource.username", "postgres");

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
        String projectRef = "qgmuonufqtmfpdrounai";
        String poolerHost = "aws-1-us-east-2.pooler.supabase.com";
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("dev");
        return environment
                .withProperty("spring.profiles.active", "dev")
                .withProperty("APP_ENV", "dev")
                .withProperty("neritech.ambiente.id", "dev")
                .withProperty("spring.security.jwt.secret", segredoBase64)
                .withProperty("neritech.backoffice.jwt-secret", segredoBase64)
                .withProperty("neritech.backoffice.mfa-chave-aes", segredoBase64)
                .withProperty("neritech.criptografia.chave", segredoBase64)
                .withProperty("neritech.backoffice.audit-hmac-chave", "a".repeat(32))
                .withProperty("neritech.identidade.hmac-chave", "b".repeat(32))
                .withProperty("neritech.identidade.chave-aes", segredoBase64)
                .withProperty("neritech.ambiente.database-name", "postgres")
                .withProperty("neritech.ambiente.database-hosts", poolerHost + ",db." + projectRef + ".supabase.co")
                .withProperty("spring.datasource.username", "postgres." + projectRef)
                .withProperty("spring.datasource.password", "unit-test-password")
                .withProperty("spring.datasource.url",
                        "jdbc:postgresql://" + poolerHost + ":5432/postgres?sslmode=verify-full")
                .withProperty("stripe.api.key", "sk_test_placeholder")
                .withProperty("neritech.platform-admin.email", "qa-admin@neritech.test");
    }
}
