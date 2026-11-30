package com.neritech.saas.empresa.service;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AssinaturaTrialExpirationService {
    private final JdbcTemplate jdbc;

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
                ON CONFLICT DO NOTHING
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
