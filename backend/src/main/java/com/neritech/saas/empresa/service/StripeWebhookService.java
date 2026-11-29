package com.neritech.saas.empresa.service;

import com.stripe.exception.StripeException;
import com.stripe.model.Event;
import com.stripe.model.Invoice;
import com.stripe.model.checkout.Session;
import com.google.gson.JsonParser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class StripeWebhookService {
    private final JdbcTemplate jdbc;
    private final PlatformTransactionManager transactionManager;
    private final StripeService stripe;
    private final StripeAssinaturaService assinaturaService;

    public void processar(Event event) {
        try {
            new TransactionTemplate(transactionManager).executeWithoutResult(status -> processarTransacional(event));
        } catch (RuntimeException falha) {
            // A falha fica fora da transação que foi revertida, sem guardar o payload Stripe.
            jdbc.update("""
                    INSERT INTO eventos_stripe
                        (stripe_event_id, tipo_evento, objeto_id, evento_criado_em, estado_processamento,
                         tentativas, codigo_erro, recebido_em, atualizado_em)
                    VALUES (?, ?, ?, ?, 'FALHA', 1, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                    ON CONFLICT (stripe_event_id) DO UPDATE SET
                        estado_processamento = CASE WHEN eventos_stripe.estado_processamento = 'PROCESSADO'
                            THEN 'PROCESSADO' ELSE 'FALHA' END,
                        tentativas = eventos_stripe.tentativas + 1,
                        objeto_id = COALESCE(eventos_stripe.objeto_id, EXCLUDED.objeto_id),
                        codigo_erro = CASE WHEN eventos_stripe.estado_processamento = 'PROCESSADO'
                            THEN eventos_stripe.codigo_erro ELSE EXCLUDED.codigo_erro END,
                        atualizado_em = CURRENT_TIMESTAMP
                    """, event.getId(), event.getType(), objetoId(event),
                    Timestamp.from(Instant.ofEpochSecond(event.getCreated())), classificar(falha));
            log.warn("Falha no processamento do webhook Stripe (tipo={})", event.getType());
            throw falha;
        }
    }

    private void processarTransacional(Event event) {
        String objetoId = objetoId(event);
        jdbc.update("""
                INSERT INTO eventos_stripe (stripe_event_id, tipo_evento, objeto_id, evento_criado_em, estado_processamento)
                VALUES (?, ?, ?, ?, 'RECEBIDO') ON CONFLICT (stripe_event_id) DO NOTHING
                """, event.getId(), event.getType(), objetoId,
                Timestamp.from(Instant.ofEpochSecond(event.getCreated())));

        var rows = jdbc.queryForList("SELECT estado_processamento FROM eventos_stripe WHERE stripe_event_id = ? FOR UPDATE",
                event.getId());
        if (rows.isEmpty() || "PROCESSADO".equals(rows.get(0).get("estado_processamento"))) return;

        jdbc.update("""
                UPDATE eventos_stripe SET estado_processamento = 'PROCESSANDO', tentativas = tentativas + 1,
                    iniciado_em = CURRENT_TIMESTAMP, codigo_erro = NULL, atualizado_em = CURRENT_TIMESTAMP,
                    objeto_id = COALESCE(objeto_id, ?)
                WHERE stripe_event_id = ?
                """, objetoId, event.getId());
        try {
            reconciliarPorTipo(event.getType(), objetoId);
        } catch (StripeException e) {
            throw new IllegalStateException("Falha temporária ao consultar o objeto Stripe.", e);
        }
        jdbc.update("""
                UPDATE eventos_stripe SET estado_processamento = 'PROCESSADO', processado_em = CURRENT_TIMESTAMP,
                    atualizado_em = CURRENT_TIMESTAMP WHERE stripe_event_id = ?
                """, event.getId());
    }

    static String objetoId(Event event) {
        String prefixo = prefixoDoObjeto(event.getType());
        if (prefixo == null || event.getData() == null) return null;
        // O evento pode usar a versão do Stripe configurada na conta. Leia só o ID
        // do payload assinado e consulte o objeto atual na versão usada pelo SDK.
        var objeto = JsonParser.parseString(event.getDataObjectDeserializer().getRawJson());
        if (!objeto.isJsonObject()) return null;
        var id = objeto.getAsJsonObject().get("id");
        if (id == null || !id.isJsonPrimitive() || !id.getAsJsonPrimitive().isString()) return null;
        String valor = id.getAsString();
        return valor.matches(prefixo + "[A-Za-z0-9_]+") ? valor : null;
    }

    private static String prefixoDoObjeto(String tipo) {
        if (tipo == null) return null;
        if (tipo.startsWith("customer.subscription.")) return "sub_";
        return switch (tipo) {
            case "checkout.session.completed", "checkout.session.async_payment_succeeded",
                    "checkout.session.async_payment_failed" -> "cs_";
            case "invoice.paid", "invoice.payment_failed" -> "in_";
            default -> null;
        };
    }

    private String classificar(RuntimeException e) {
        if (e instanceof org.springframework.dao.DataAccessException) return "ERRO_BANCO";
        if (e instanceof IllegalArgumentException) return "EVENTO_INVALIDO";
        return "FALHA_PROCESSAMENTO";
    }

    public java.util.List<Map<String, Object>> falhasRecentes(int limite) {
        int pageSize = Math.max(1, Math.min(100, limite));
        return jdbc.queryForList("""
                SELECT stripe_event_id, tipo_evento, objeto_id, tentativas, codigo_erro, recebido_em
                FROM eventos_stripe WHERE estado_processamento = 'FALHA'
                ORDER BY recebido_em DESC LIMIT ?
                """, pageSize);
    }

    public void reprocessar(String eventId) {
        try {
            new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
                Map<String,Object> row = jdbc.queryForMap("""
                        SELECT stripe_event_id, tipo_evento, objeto_id, estado_processamento
                        FROM eventos_stripe WHERE stripe_event_id = ? FOR UPDATE
                        """, eventId);
                if ("PROCESSADO".equals(row.get("estado_processamento"))) return;
                String type = row.get("tipo_evento").toString();
                String objectId = (String) row.get("objeto_id");
                jdbc.update("""
                        UPDATE eventos_stripe SET estado_processamento = 'PROCESSANDO', tentativas = tentativas + 1,
                            iniciado_em = CURRENT_TIMESTAMP, codigo_erro = NULL WHERE stripe_event_id = ?
                        """, eventId);
                try {
                    if (objectId == null && prefixoDoObjeto(type) != null) {
                        objectId = objetoId(Event.retrieve(eventId, stripe.requestOptions(null)));
                        jdbc.update("UPDATE eventos_stripe SET objeto_id = ? WHERE stripe_event_id = ?", objectId, eventId);
                    }
                    reconciliarPorTipo(type, objectId);
                } catch (StripeException e) {
                    throw new IllegalStateException("Falha temporária ao consultar o objeto Stripe.", e);
                }
                jdbc.update("""
                        UPDATE eventos_stripe SET estado_processamento = 'PROCESSADO', processado_em = CURRENT_TIMESTAMP,
                            atualizado_em = CURRENT_TIMESTAMP WHERE stripe_event_id = ?
                        """, eventId);
            });
        } catch (RuntimeException failure) {
            jdbc.update("""
                    UPDATE eventos_stripe SET estado_processamento = 'FALHA', tentativas = tentativas + 1,
                        codigo_erro = ?, atualizado_em = CURRENT_TIMESTAMP
                    WHERE stripe_event_id = ? AND estado_processamento <> 'PROCESSADO'
                    """,
                    classificar(failure), eventId);
            throw failure;
        }
    }

    private void reconciliarPorTipo(String type, String objectId) throws StripeException {
        if (prefixoDoObjeto(type) == null) return;
        if (objectId == null) throw new IllegalArgumentException("Objeto do evento Stripe não reconhecido.");
        if (type.startsWith("customer.subscription.")) {
            assinaturaService.sincronizarAtual(objectId);
            if ("customer.subscription.trial_will_end".equals(type)) assinaturaService.notificarFimTeste(objectId);
        } else if (type.startsWith("checkout.session.")) {
            Session session = Session.retrieve(objectId, stripe.requestOptions(null));
            if ("checkout.session.async_payment_failed".equals(type)) {
                assinaturaService.registrarCheckoutFalho(session.getId());
            } else if ("checkout.session.completed".equals(type)
                    || "checkout.session.async_payment_succeeded".equals(type)) {
                assinaturaService.registrarCheckoutConcluido(session);
                if (session.getSubscription() != null) assinaturaService.sincronizarAtual(session.getSubscription());
            }
        } else if (type.startsWith("invoice.")) {
            Invoice invoice = Invoice.retrieve(objectId, stripe.requestOptions(null));
            assinaturaService.registrarFatura(invoice,
                    "invoice.payment_failed".equals(type) && !"paid".equals(invoice.getStatus()));
            if (invoice.getSubscription() != null) assinaturaService.sincronizarAtual(invoice.getSubscription());
        }
    }
}
