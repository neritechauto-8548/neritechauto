package com.neritech.saas.backoffice.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthEndpoint;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficeIntegracaoMonitoramentoServiceTest {
    @InjectMocks BackofficeIntegracaoMonitoramentoService service;
    @Mock JdbcTemplate banco;
    @Mock HealthEndpoint healthEndpoint;
    @Mock Environment environment;

    @Test
    void listaIntegracoesComoPendentesQuandoCredenciaisNaoEstaoConfiguradas() {
        doReturn(List.of()).when(banco).query(anyString(), any(RowMapper.class));
        when(environment.getProperty("spring.mail.host")).thenReturn(null);

        var integracoes = service.listarIntegracoes();

        assertThat(integracoes).hasSize(4);
        assertThat(integracoes).allSatisfy(item -> assertThat(item.evidencias()).doesNotContain("sk_live", "whsec_"));
        assertThat(integracoes.stream().filter(item -> item.codigo().equals("STRIPE_API")).findFirst().orElseThrow().estado())
                .isEqualTo("PENDENTE_CONFIGURACAO");
        assertThat(integracoes.stream().filter(item -> item.codigo().equals("OBJECT_STORAGE")).findFirst().orElseThrow().estado())
                .isEqualTo("NAO_IMPLEMENTADO");
    }

    @Test
    void resumeHealthCheckEFilasSemExporDetalhesDoActuator() {
        LocalDateTime recebido = LocalDateTime.of(2026, 11, 29, 12, 30);
        when(healthEndpoint.healthForPath("db")).thenReturn(Health.up().withDetail("database", "neritech-prod").build());
        when(banco.queryForMap(anyString()))
                .thenReturn(Map.of("recebidos", 2L, "processando", 1L, "falhas", 3L, "ultimo_evento", Timestamp.valueOf(recebido)))
                .thenReturn(Map.of("em_aberto", 8L, "sla_vencido", 1L));

        var resumo = service.monitorar();

        assertThat(resumo.componentes()).extracting("estado").contains("OPERACIONAL");
        assertThat(resumo.componentes()).extracting("detalhe").doesNotContain("neritech-prod");
        assertThat(resumo.webhooksStripe()).satisfies(eventos -> {
            assertThat(eventos.recebidos()).isEqualTo(2);
            assertThat(eventos.processando()).isEqualTo(1);
            assertThat(eventos.falhas()).isEqualTo(3);
            assertThat(eventos.estado()).isEqualTo("ATENCAO");
            assertThat(eventos.ultimoRecebidoEm()).isEqualTo(recebido);
        });
        assertThat(resumo.filaSuporte().slaVencido()).isEqualTo(1);
    }
}
