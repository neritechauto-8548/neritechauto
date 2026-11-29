package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeIntegracaoItem;
import com.neritech.saas.backoffice.dto.BackofficeMonitoramentoResumo;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.actuate.health.HealthComponent;
import org.springframework.boot.actuate.health.HealthEndpoint;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BackofficeIntegracaoMonitoramentoService {
    private final JdbcTemplate banco;
    private final HealthEndpoint healthEndpoint;
    private final Environment environment;
    @Value("${stripe.api.key:}") private String chaveStripe;
    @Value("${stripe.webhook.secret:}") private String segredoWebhookStripe;

    @Transactional(readOnly = true)
    public List<BackofficeIntegracaoItem> listarIntegracoes() {
        List<BackofficeIntegracaoItem> itens = new ArrayList<>();
        boolean stripeApi = configurado(chaveStripe);
        boolean stripeWebhook = configurado(segredoWebhookStripe);
        itens.add(new BackofficeIntegracaoItem("STRIPE_API", "Stripe — API de cobrança", "PAGAMENTOS",
                stripeApi ? "CONFIGURADO_SEM_VERIFICACAO_REDE" : "PENDENTE_CONFIGURACAO",
                stripeApi ? "Credencial presente; conectividade não verificada nesta consulta." : "Credencial de API ausente.", null));
        itens.add(new BackofficeIntegracaoItem("STRIPE_WEBHOOK", "Stripe — webhooks", "PAGAMENTOS",
                stripeWebhook ? "CONFIGURADO_SEM_VERIFICACAO_REDE" : "PENDENTE_CONFIGURACAO",
                stripeWebhook ? "Segredo presente; a atividade recebida é exibida no monitoramento." : "Segredo de assinatura do webhook ausente.", null));

        List<BackofficeIntegracaoItem> fontes = banco.query("""
                select codigo, nome, tipo, situacao_licenca, validado_em
                from catalogo_fontes order by nome, id
                """, (rs, row) -> {
            String licenca = rs.getString("situacao_licenca");
            String estado = switch (licenca) {
                case "VALIDADA" -> "LICENCA_VALIDADA_SEM_VERIFICACAO_REDE";
                case "RECUSADA" -> "LICENCA_RECUSADA";
                default -> "PENDENTE_LICENCA";
            };
            return new BackofficeIntegracaoItem("CATALOGO_" + rs.getString("codigo"), rs.getString("nome"), "CATALOGO",
                    estado, "Fonte " + rs.getString("tipo") + "; licença " + licenca.toLowerCase(java.util.Locale.ROOT) + ".",
                    dataHora(rs.getTimestamp("validado_em")));
        });
        itens.addAll(fontes);
        boolean email = configurado(environment.getProperty("spring.mail.host"));
        itens.add(new BackofficeIntegracaoItem("EMAIL", "Serviço de e-mail", "COMUNICACAO",
                email ? "CONFIGURADO_SEM_VERIFICACAO_REDE" : "PENDENTE_CONFIGURACAO",
                email ? "Servidor configurado; envio e conectividade não foram verificados." : "Host SMTP ausente.", null));
        itens.add(new BackofficeIntegracaoItem("OBJECT_STORAGE", "Object Storage", "ARQUIVOS", "NAO_IMPLEMENTADO",
                "O Backoffice ainda não possui um adaptador S3/MinIO ativo.", null));
        return itens;
    }

    @Transactional(readOnly = true)
    public BackofficeMonitoramentoResumo monitorar() {
        String estadoBanco = "INDETERMINADO";
        String detalheBanco = "A verificação de saúde do datasource não está disponível.";
        try {
            HealthComponent db = healthEndpoint.healthForPath("db");
            if (db != null && db.getStatus() != null) {
                estadoBanco = switch (db.getStatus().getCode()) { case "UP" -> "OPERACIONAL"; case "DOWN", "OUT_OF_SERVICE" -> "INDISPONIVEL"; default -> "INDETERMINADO"; };
                detalheBanco = "Health check do datasource: " + db.getStatus().getCode() + ".";
            }
        } catch (RuntimeException indisponivel) {
            estadoBanco = "INDETERMINADO";
        }
        long recebidos = 0, processando = 0, falhas = 0;
        boolean webhooksDisponiveis = true;
        LocalDateTime ultimoEvento = null;
        try {
            var eventos = banco.queryForMap("""
                    select count(*) filter (where estado_processamento='RECEBIDO') recebidos,
                           count(*) filter (where estado_processamento='PROCESSANDO') processando,
                           count(*) filter (where estado_processamento='FALHA') falhas,
                           max(recebido_em) ultimo_evento
                    from eventos_stripe
                    """);
            recebidos = ((Number) eventos.get("recebidos")).longValue();
            processando = ((Number) eventos.get("processando")).longValue();
            falhas = ((Number) eventos.get("falhas")).longValue();
            ultimoEvento = dataHora((Timestamp) eventos.get("ultimo_evento"));
        } catch (RuntimeException ignorado) { webhooksDisponiveis = false; }
        long abertos = 0, vencidos = 0;
        boolean filaDisponivel = true;
        try {
            var fila = banco.queryForMap("""
                    select count(*) filter (where status not in ('RESOLVIDO','FECHADO')) em_aberto,
                           count(*) filter (where status not in ('RESOLVIDO','FECHADO') and sla_vence_em < current_timestamp) sla_vencido
                    from chamados_suporte_backoffice
                    """);
            abertos = ((Number) fila.get("em_aberto")).longValue();
            vencidos = ((Number) fila.get("sla_vencido")).longValue();
        } catch (RuntimeException ignorado) { filaDisponivel = false; }
        List<BackofficeMonitoramentoResumo.Componente> componentes = List.of(
                new BackofficeMonitoramentoResumo.Componente("BACKEND", "API do Backoffice", "OPERACIONAL", "VERIFICADO", "Esta resposta confirma que a API administrativa respondeu."),
                new BackofficeMonitoramentoResumo.Componente("POSTGRESQL", "PostgreSQL", estadoBanco, "HEALTH_CHECK", detalheBanco));
        return new BackofficeMonitoramentoResumo(componentes,
                new BackofficeMonitoramentoResumo.WebhooksStripe(recebidos, processando, falhas, ultimoEvento,
                        webhooksDisponiveis ? (falhas > 0 || recebidos > 0 || processando > 0 ? "ATENCAO" : "SEM_PENDENCIAS") : "INDISPONIVEL", webhooksDisponiveis),
                new BackofficeMonitoramentoResumo.FilaSuporte(abertos, vencidos, filaDisponivel));
    }

    private boolean configurado(String value) { return value != null && !value.isBlank(); }
    private LocalDateTime dataHora(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
}
