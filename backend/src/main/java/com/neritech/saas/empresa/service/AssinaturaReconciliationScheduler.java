package com.neritech.saas.empresa.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "assinatura.reconciliacao.enabled", havingValue = "true", matchIfMissing = true)
class AssinaturaSchedulingConfiguration {}

@Component
@RequiredArgsConstructor
@Slf4j
@ConditionalOnProperty(name = "assinatura.reconciliacao.enabled", havingValue = "true", matchIfMissing = true)
public class AssinaturaReconciliationScheduler {
    private final JdbcTemplate jdbc;
    private final StripeService stripe;
    private final StripeAssinaturaService assinaturaService;
    private final NotificacaoAssinaturaDispatcher notificacoes;

    @Scheduled(fixedDelayString = "${assinatura.notificacoes.intervalo-ms:60000}", initialDelayString = "${assinatura.notificacoes.atraso-inicial-ms:30000}")
    public void despacharNotificacoes() {
        try {
            notificacoes.despacharPendentes();
            notificacoes.despacharEmailsPendentes();
        } catch (Exception e) {
            log.warn("O despacho das notificações de assinatura falhou temporariamente.");
        }
    }

    @Scheduled(fixedDelayString = "${assinatura.reconciliacao.intervalo-ms:21600000}", initialDelayString = "${assinatura.reconciliacao.atraso-inicial-ms:60000}")
    public void reconciliarStripe() {
        if (!stripe.isConfigured()) return;
        List<String> ids = jdbc.queryForList("""
                SELECT stripe_subscription_id FROM assinaturas_empresas
                WHERE stripe_subscription_id IS NOT NULL
                  AND status IN ('ATIVO', 'TESTE', 'ATRASADO', 'SUSPENSO', 'INCOMPLETO')
                ORDER BY data_fim ASC LIMIT 100
                """, String.class);
        for (String id : ids) {
            try { assinaturaService.sincronizarAtual(id); }
            catch (Exception e) { log.warn("Reconciliação de assinatura Stripe falhou temporariamente."); }
        }
    }

    @Scheduled(cron = "${assinatura.trial.expiracao-cron:0 20 * * * *}", zone = "America/Fortaleza")
    @Transactional
    public void atualizarCicloTrial() {
        jdbc.update("""
                INSERT INTO notificacoes_assinatura (empresa_id, evento, referencia, canal, estado)
                SELECT a.empresa_id, 'TESTE_PROXIMO_VENCIMENTO', a.id::text, 'SISTEMA', 'PENDENTE'
                FROM assinaturas_empresas a
                WHERE a.status = 'TESTE'
                  AND (COALESCE(a.trial_ends_at, a.data_fim::timestamp) AT TIME ZONE 'America/Sao_Paulo') > CURRENT_TIMESTAMP
                  AND (COALESCE(a.trial_ends_at, a.data_fim::timestamp) AT TIME ZONE 'America/Sao_Paulo') <= CURRENT_TIMESTAMP + INTERVAL '3 days'
                ON CONFLICT DO NOTHING
                """);
        jdbc.update("""
                INSERT INTO historico_assinaturas
                    (empresa_id, assinatura_id, plano_id, status_anterior, status_novo, origem)
                SELECT a.empresa_id, a.id, a.plano_id, 'TESTE', 'TESTE_EXPIRADO', 'SISTEMA'
                FROM assinaturas_empresas a
                WHERE a.status = 'TESTE'
                  AND a.stripe_subscription_id IS NULL
                  AND (COALESCE(a.trial_ends_at, a.data_fim::timestamp) AT TIME ZONE 'America/Sao_Paulo') <= CURRENT_TIMESTAMP
                """);
        jdbc.update("""
                INSERT INTO notificacoes_assinatura (empresa_id, evento, referencia, canal, estado)
                SELECT a.empresa_id, 'TESTE_ENCERRADO', a.id::text, 'SISTEMA', 'PENDENTE'
                FROM assinaturas_empresas a
                WHERE a.status = 'TESTE'
                  AND a.stripe_subscription_id IS NULL
                  AND (COALESCE(a.trial_ends_at, a.data_fim::timestamp) AT TIME ZONE 'America/Sao_Paulo') <= CURRENT_TIMESTAMP
                ON CONFLICT DO NOTHING
                """);
        jdbc.update("UPDATE historico_testes SET status = 'EXPIRADO' WHERE status = 'ATIVO' AND termina_em <= CURRENT_TIMESTAMP");
        jdbc.update("""
                UPDATE assinaturas_empresas SET status = 'TESTE_EXPIRADO'
                WHERE status = 'TESTE'
                  AND stripe_subscription_id IS NULL
                  AND (COALESCE(trial_ends_at, data_fim::timestamp) AT TIME ZONE 'America/Sao_Paulo') <= CURRENT_TIMESTAMP
                """);
    }
}
