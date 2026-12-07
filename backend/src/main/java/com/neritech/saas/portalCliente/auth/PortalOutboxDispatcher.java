package com.neritech.saas.portalCliente.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.trial.service.DocumentoSegurancaService;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.sql.SQLException;

/**
 * Delivers the Portal security notice to the address that was replaced.
 * Other Portal outbox event types are deliberately outside this processor.
 */
@Component
@Profile({"dev", "hml", "prd"})
public class PortalOutboxDispatcher {
    private static final Logger log = LoggerFactory.getLogger(PortalOutboxDispatcher.class);
    private static final int MAX_TENTATIVAS = 5;
    private static final int TAMANHO_LOTE = 20;
    private static final String TIPO_AVISO_EMAIL_ALTERADO = "ALERTA_EMAIL_ALTERADO_PORTAL";

    private final JdbcTemplate jdbc;
    private final PortalTokens tokens;
    private final DocumentoSegurancaService protecao;
    private final ObjectMapper json;
    private final JavaMailSender mailSender;
    private final String remetente;

    public PortalOutboxDispatcher(JdbcTemplate jdbc, PortalTokens tokens, DocumentoSegurancaService protecao,
                                  ObjectMapper json, JavaMailSender mailSender,
                                  @Value("${spring.mail.username:}") String remetente) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.protecao = protecao;
        this.json = json;
        this.mailSender = mailSender;
        this.remetente = remetente == null ? "" : remetente.trim();
    }

    @Scheduled(fixedDelayString = "${neritech.portal.outbox.intervalo-ms:5000}",
            initialDelayString = "${neritech.portal.outbox.atraso-inicial-ms:10000}")
    public void processarLoteAgendado() {
        if (remetente.isBlank()) return;
        for (int i = 0; i < TAMANHO_LOTE && processarUmEventoDisponivel(); i++) {
            // Process one row at a time so SMTP latency does not hold database locks.
        }
    }

    /** Processes one eligible security notice; exposed for focused integration checks. */
    public boolean processarUmEventoDisponivel() {
        if (remetente.isBlank()) return false;
        Evento evento = reservarProximoEvento();
        if (evento == null) return false;
        try {
            enviar(evento);
            int atualizadas = jdbc.update("""
                    UPDATE public.outbox_portal
                    SET estado='ENVIADA', processada_em=CURRENT_TIMESTAMP, ultimo_erro_codigo=NULL
                    WHERE id=? AND estado='PROCESSANDO'
                    """, evento.id());
            if (atualizadas != 1) log.warn("Estado do evento de outbox do Portal mudou antes da confirmação SMTP.");
        } catch (CargaInvalidaException invalida) {
            registrarFalha(evento, "CARGA_INVALIDA", true);
        } catch (Exception falha) {
            registrarFalha(evento, "SMTP_FALHA", false);
        }
        return true;
    }

    private Evento reservarProximoEvento() {
        return jdbc.query("""
                WITH candidato AS (
                    SELECT id
                    FROM public.outbox_portal
                    WHERE tipo_evento=?
                      AND estado IN ('PENDENTE','FALHA','PROCESSANDO')
                      AND proxima_tentativa_em <= CURRENT_TIMESTAMP
                      AND tentativas < ?
                    ORDER BY id
                    LIMIT 1
                    FOR UPDATE SKIP LOCKED
                )
                UPDATE public.outbox_portal o
                SET estado='PROCESSANDO', tentativas=o.tentativas+1,
                    proxima_tentativa_em=CURRENT_TIMESTAMP + INTERVAL '5 minutes',
                    processada_em=NULL
                FROM candidato c
                WHERE o.id=c.id
                RETURNING o.id, o.chave_idempotencia, o.destinatario_digest, o.payload_cifrado, o.tentativas
                """, this::mapearEvento, TIPO_AVISO_EMAIL_ALTERADO, MAX_TENTATIVAS)
                .stream().findFirst().orElse(null);
    }

    private void enviar(Evento evento) throws Exception {
        JsonNode payload;
        try {
            payload = json.readTree(protecao.decifrar(evento.payloadCifrado()));
        } catch (Exception invalida) {
            throw new CargaInvalidaException(invalida);
        }
        String destinatario = texto(payload, "destinatario");
        String emailNovo = texto(payload, "emailNovo");
        if (!TIPO_AVISO_EMAIL_ALTERADO.equals(texto(payload, "tipo"))
                || !tokens.hmac("OUTBOX_DESTINATARIO", destinatario).equals(evento.destinatarioDigest())) {
            throw new CargaInvalidaException(null);
        }
        validarEndereco(destinatario);
        validarEndereco(emailNovo);
        validarEndereco(remetente);

        MimeMessage mensagem = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(mensagem, false, StandardCharsets.UTF_8.name());
        helper.setFrom(remetente);
        helper.setTo(destinatario);
        helper.setSubject("Aviso de seguranca: endereco de e-mail alterado");
        helper.setText("O endereco de e-mail associado a sua conta do Portal do Cliente foi alterado para "
                + emailNovo + ". Se voce nao solicitou essa alteracao, entre em contato com a oficina para proteger o acesso.", false);
        mensagem.setHeader("Message-ID", "<portal-outbox-" + evento.chaveIdempotencia().trim() + "@neritech.invalid>");
        mailSender.send(mensagem);
    }

    private void registrarFalha(Evento evento, String codigo, boolean permanente) {
        long atrasoSegundos = Math.min(3600L, 30L << Math.min(evento.tentativas() - 1, 6));
        String estado = permanente || evento.tentativas() >= MAX_TENTATIVAS ? "FALHA" : "PENDENTE";
        jdbc.update("""
                UPDATE public.outbox_portal
                SET estado=?, tentativas=CASE WHEN ? THEN ? ELSE tentativas END,
                    processada_em=NULL, ultimo_erro_codigo=?,
                    proxima_tentativa_em=CURRENT_TIMESTAMP + (? * INTERVAL '1 second')
                WHERE id=? AND estado='PROCESSANDO'
                """, estado, permanente, MAX_TENTATIVAS, codigo, atrasoSegundos, evento.id());
        log.warn("Falha ao processar evento de outbox do Portal; evento={}, codigo={}, tentativa={}",
                evento.id(), codigo, evento.tentativas());
    }

    private String texto(JsonNode payload, String campo) {
        JsonNode valor = payload == null ? null : payload.get(campo);
        if (valor == null || !valor.isTextual() || valor.asText().isBlank()) {
            throw new CargaInvalidaException(null);
        }
        return valor.asText().trim();
    }

    private void validarEndereco(String endereco) {
        try {
            InternetAddress parsed = new InternetAddress(endereco, true);
            parsed.validate();
        } catch (Exception invalido) {
            throw new CargaInvalidaException(invalido);
        }
    }

    private Evento mapearEvento(ResultSet rs, int row) throws SQLException {
        return new Evento(rs.getLong("id"), rs.getString("chave_idempotencia"),
                rs.getString("destinatario_digest"), rs.getString("payload_cifrado"), rs.getInt("tentativas"));
    }

    private record Evento(long id, String chaveIdempotencia, String destinatarioDigest,
                          String payloadCifrado, int tentativas) { }

    private static final class CargaInvalidaException extends RuntimeException {
        private CargaInvalidaException(Throwable causa) { super("Payload do outbox inválido.", causa); }
    }
}
