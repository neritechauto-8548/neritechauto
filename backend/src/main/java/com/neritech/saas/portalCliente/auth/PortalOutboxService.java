package com.neritech.saas.portalCliente.auth;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.trial.service.DocumentoSegurancaService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class PortalOutboxService {
    private final JdbcTemplate jdbc;
    private final PortalTokens tokens;
    private final DocumentoSegurancaService protecao;
    private final ObjectMapper json;

    public PortalOutboxService(JdbcTemplate jdbc, PortalTokens tokens,
                               DocumentoSegurancaService protecao, ObjectMapper json) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.protecao = protecao;
        this.json = json;
    }

    public void enfileirarConvite(long conviteId, String email, String url) {
        String idempotency = tokens.hmac("OUTBOX_IDEMPOTENCIA", "CONVITE:" + conviteId);
        String recipientDigest = tokens.hmac("OUTBOX_DESTINATARIO", email);
        String encryptedPayload;
        try {
            encryptedPayload = protecao.cifrar(json.writeValueAsString(Map.of(
                    "conviteId", conviteId,
                    "destinatario", email,
                    "url", url,
                    "tipo", "CONVITE_PORTAL")));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível preparar o convite protegido.", e);
        }
        jdbc.update("""
                INSERT INTO public.outbox_portal
                    (chave_idempotencia, tipo_evento, destinatario_digest, payload_cifrado, estado,
                     tentativas, criada_em, proxima_tentativa_em)
                VALUES (?, 'CONVITE_PORTAL', ?, ?, 'PENDENTE', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON CONFLICT (chave_idempotencia) DO NOTHING
                """, idempotency, recipientDigest, encryptedPayload);
    }

    public void enfileirarRecuperacao(long tokenId, String email, String url) {
        String idempotency = tokens.hmac("OUTBOX_IDEMPOTENCIA", "RECUPERACAO:" + tokenId);
        String recipientDigest = tokens.hmac("OUTBOX_DESTINATARIO", email);
        String encryptedPayload;
        try {
            encryptedPayload = protecao.cifrar(json.writeValueAsString(Map.of(
                    "tokenId", tokenId,
                    "destinatario", email,
                    "url", url,
                    "tipo", "RECUPERACAO_CONTA_PORTAL")));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível preparar a recuperação do Portal.", e);
        }
        jdbc.update("""
                INSERT INTO public.outbox_portal
                    (chave_idempotencia, tipo_evento, destinatario_digest, payload_cifrado, estado,
                     tentativas, criada_em, proxima_tentativa_em)
                VALUES (?, 'RECUPERACAO_CONTA_PORTAL', ?, ?, 'PENDENTE', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON CONFLICT (chave_idempotencia) DO NOTHING
                """, idempotency, recipientDigest, encryptedPayload);
    }

    public void enfileirarConfirmacaoEmail(long tokenId, String email, String url) {
        String idempotency = tokens.hmac("OUTBOX_IDEMPOTENCIA", "ALTERACAO_EMAIL:" + tokenId);
        String recipientDigest = tokens.hmac("OUTBOX_DESTINATARIO", email);
        String encryptedPayload;
        try {
            encryptedPayload = protecao.cifrar(json.writeValueAsString(Map.of(
                    "tokenId", tokenId,
                    "destinatario", email,
                    "url", url,
                    "tipo", "CONFIRMACAO_EMAIL_PORTAL")));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível preparar a confirmação de e-mail do Portal.", e);
        }
        jdbc.update("""
                INSERT INTO public.outbox_portal
                    (chave_idempotencia, tipo_evento, destinatario_digest, payload_cifrado, estado,
                     tentativas, criada_em, proxima_tentativa_em)
                VALUES (?, 'CONFIRMACAO_EMAIL_PORTAL', ?, ?, 'PENDENTE', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON CONFLICT (chave_idempotencia) DO NOTHING
                """, idempotency, recipientDigest, encryptedPayload);
    }

    public void enfileirarAvisoEmailAlterado(long tokenId, String emailAnterior, String emailNovo) {
        String idempotency = tokens.hmac("OUTBOX_IDEMPOTENCIA", "EMAIL_ALTERADO:" + tokenId);
        String recipientDigest = tokens.hmac("OUTBOX_DESTINATARIO", emailAnterior);
        String encryptedPayload;
        try {
            encryptedPayload = protecao.cifrar(json.writeValueAsString(Map.of(
                    "destinatario", emailAnterior,
                    "emailNovo", emailNovo,
                    "tipo", "ALERTA_EMAIL_ALTERADO_PORTAL")));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível preparar o aviso de segurança do Portal.", e);
        }
        jdbc.update("""
                INSERT INTO public.outbox_portal
                    (chave_idempotencia, tipo_evento, destinatario_digest, payload_cifrado, estado,
                     tentativas, criada_em, proxima_tentativa_em)
                VALUES (?, 'ALERTA_EMAIL_ALTERADO_PORTAL', ?, ?, 'PENDENTE', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON CONFLICT (chave_idempotencia) DO NOTHING
                """, idempotency, recipientDigest, encryptedPayload);
    }
}
