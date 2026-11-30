package com.neritech.saas.empresa.service;

import com.neritech.saas.common.concurrency.PostgresJobLock;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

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
    private final AssinaturaTrialExpirationService expiracaoTrial;
    private final PostgresJobLock locks;

    @Scheduled(fixedDelayString = "${assinatura.notificacoes.intervalo-ms:60000}", initialDelayString = "${assinatura.notificacoes.atraso-inicial-ms:30000}")
    public void despacharNotificacoes() {
        locks.executarSeDisponivel("neritech:assinaturas:notificacoes", () -> {
            try {
                notificacoes.despacharPendentes();
                notificacoes.despacharEmailsPendentes();
            } catch (Exception e) {
                log.warn("O despacho das notificações de assinatura falhou temporariamente.");
            }
        });
    }

    @Scheduled(fixedDelayString = "${assinatura.reconciliacao.intervalo-ms:21600000}", initialDelayString = "${assinatura.reconciliacao.atraso-inicial-ms:60000}")
    public void reconciliarStripe() {
        if (!stripe.isConfigured()) return;
        locks.executarSeDisponivel("neritech:assinaturas:stripe-reconciliation", () -> {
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
        });
    }

    @Scheduled(cron = "${assinatura.trial.expiracao-cron:0 20 * * * *}", zone = "America/Fortaleza")
    public void atualizarCicloTrial() {
        locks.executarSeDisponivel("neritech:assinaturas:trial-expiration", expiracaoTrial::atualizarCicloTrial);
    }
}
