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

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.sql.SQLException;

/** Delivers essential account-security and preference-controlled operational Portal messages. */
@Component
@Profile({"dev", "hml", "prd"})
public class PortalOutboxDispatcher {
    private static final Logger log = LoggerFactory.getLogger(PortalOutboxDispatcher.class);
    private static final int MAX_TENTATIVAS = 5;
    private static final int TAMANHO_LOTE = 20;
    private static final String TIPO_AVISO_EMAIL_ALTERADO = "ALERTA_EMAIL_ALTERADO_PORTAL";
    private static final String TIPO_CONVITE = "CONVITE_PORTAL";
    private static final String TIPO_NOTIFICACAO_OPERACIONAL = "NOTIFICACAO_OPERACIONAL_EMAIL";
    private static final java.util.Set<String> FINALIDADES_OPERACIONAIS = java.util.Set.of(
            "AGENDAMENTO", "ORCAMENTO", "SERVICO", "RETIRADA", "MANUTENCAO");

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

    /** Processes one eligible message; exposed for focused integration checks. */
    public boolean processarUmEventoDisponivel() {
        if (remetente.isBlank()) return false;
        Evento evento = reservarProximoEvento();
        if (evento == null) return false;
        try {
            if (!enviar(evento)) {
                cancelar(evento, TIPO_CONVITE.equals(evento.tipoEvento())
                        ? "CONVITE_NAO_ELEGIVEL" : "OPERACIONAL_NAO_ELEGIVEL");
                return true;
            }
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
                    WHERE tipo_evento IN (?, ?, ?)
                      AND estado IN ('PENDENTE','FALHA','PROCESSANDO')
                      AND proxima_tentativa_em <= CURRENT_TIMESTAMP
                      AND tentativas < ?
                    ORDER BY CASE WHEN tipo_evento=? THEN 0
                                  WHEN tipo_evento=? THEN 1 ELSE 2 END, id
                    LIMIT 1
                    FOR UPDATE SKIP LOCKED
                )
                UPDATE public.outbox_portal o
                SET estado='PROCESSANDO', tentativas=o.tentativas+1,
                    proxima_tentativa_em=CURRENT_TIMESTAMP + INTERVAL '5 minutes',
                    processada_em=NULL
                FROM candidato c
                WHERE o.id=c.id
                RETURNING o.id, o.chave_idempotencia, o.tipo_evento, o.destinatario_digest,
                          o.payload_cifrado, o.tentativas
                """, this::mapearEvento, TIPO_AVISO_EMAIL_ALTERADO, TIPO_NOTIFICACAO_OPERACIONAL,
                TIPO_CONVITE, MAX_TENTATIVAS, TIPO_AVISO_EMAIL_ALTERADO, TIPO_CONVITE)
                .stream().findFirst().orElse(null);
    }

    private boolean enviar(Evento evento) throws Exception {
        JsonNode payload;
        try {
            payload = json.readTree(protecao.decifrar(evento.payloadCifrado()));
        } catch (Exception invalida) {
            throw new CargaInvalidaException(invalida);
        }
        String tipo = texto(payload, "tipo");
        if (TIPO_AVISO_EMAIL_ALTERADO.equals(tipo) && TIPO_AVISO_EMAIL_ALTERADO.equals(evento.tipoEvento())) {
            enviarAvisoEmailAlterado(evento, payload);
            return true;
        }
        if (TIPO_CONVITE.equals(tipo) && TIPO_CONVITE.equals(evento.tipoEvento())) {
            return enviarConvite(evento, payload);
        }
        if (TIPO_NOTIFICACAO_OPERACIONAL.equals(tipo)
                && TIPO_NOTIFICACAO_OPERACIONAL.equals(evento.tipoEvento())) {
            return enviarNotificacaoOperacional(evento, payload);
        }
        throw new CargaInvalidaException(null);
    }

    private boolean enviarConvite(Evento evento, JsonNode payload) throws Exception {
        long conviteId = numeroPositivo(payload, "conviteId");
        String destinatario = texto(payload, "destinatario");
        String url = texto(payload, "url");
        String token = tokenDoLink(url);
        if (!tokens.hmac("OUTBOX_DESTINATARIO", destinatario).equals(evento.destinatarioDigest())) {
            throw new CargaInvalidaException(null);
        }
        validarEndereco(destinatario);
        validarEndereco(remetente);

        Boolean elegivel = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1
                    FROM public.convites_portal cv
                    JOIN public.vinculos_portal v ON v.id=cv.vinculo_id
                    JOIN public.empresa e ON e.id=v.empresa_id
                    WHERE cv.id=? AND cv.token_digest=? AND cv.destinatario_normalizado=?
                      AND cv.estado='EMITIDO' AND cv.expira_em>CURRENT_TIMESTAMP
                      AND v.estado='PENDENTE_ACEITE' AND v.email_destino_normalizado=?
                      AND e.ativo=true
                      AND ((cv.finalidade='ATIVACAO' AND NOT EXISTS (
                                SELECT 1 FROM public.contas_portal c
                                WHERE c.email_normalizado=cv.destinatario_normalizado))
                           OR (cv.finalidade='ACEITE_VINCULO' AND EXISTS (
                                SELECT 1 FROM public.contas_portal c
                                WHERE c.email_normalizado=cv.destinatario_normalizado AND c.estado='ATIVA')))
                )
                """, Boolean.class, conviteId, tokens.digest(token), destinatario, destinatario);
        if (!Boolean.TRUE.equals(elegivel)) return false;

        MimeMessage mensagem = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(mensagem, false, StandardCharsets.UTF_8.name());
        helper.setFrom(remetente);
        helper.setTo(destinatario);
        helper.setSubject("Seu convite para o Portal do Cliente NERITECH AUTO");
        helper.setText("Olá,\n\nA oficina convidou você a acessar informações do seu cadastro no Portal do Cliente NERITECH AUTO.\n"
                + "Para criar sua senha e aceitar o vínculo, acesse o link abaixo:\n\n" + url + "\n\n"
                + "O link é de uso único e tem prazo de validade. Se você não esperava este convite, ignore esta mensagem.", false);
        mensagem.setHeader("Message-ID", "<portal-outbox-" + evento.chaveIdempotencia().trim() + "@neritech.invalid>");
        mailSender.send(mensagem);
        return true;
    }

    private String tokenDoLink(String url) {
        try {
            URI uri = URI.create(url);
            String esquema = uri.getScheme();
            String host = uri.getHost();
            boolean https = "https".equalsIgnoreCase(esquema);
            boolean httpLocal = "http".equalsIgnoreCase(esquema) && host != null
                    && java.util.Set.of("localhost", "127.0.0.1", "::1", "[::1]").contains(host.toLowerCase(java.util.Locale.ROOT));
            if ((!https && !httpLocal) || host == null || uri.getUserInfo() != null || uri.getQuery() != null
                    || !uri.getPath().endsWith("/convite")) {
                throw new IllegalArgumentException("URL de convite inválida.");
            }
            java.util.regex.Matcher token = java.util.regex.Pattern
                    .compile("^token=([A-Za-z0-9_-]{43})$").matcher(uri.getFragment() == null ? "" : uri.getFragment());
            if (!token.matches()) throw new IllegalArgumentException("Token de convite inválido.");
            return token.group(1);
        } catch (RuntimeException invalida) {
            throw new CargaInvalidaException(invalida);
        }
    }

    private void enviarAvisoEmailAlterado(Evento evento, JsonNode payload) throws Exception {
        String destinatario = texto(payload, "destinatario");
        String emailNovo = texto(payload, "emailNovo");
        if (!tokens.hmac("OUTBOX_DESTINATARIO", destinatario).equals(evento.destinatarioDigest())) {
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

    private boolean enviarNotificacaoOperacional(Evento evento, JsonNode payload) throws Exception {
        long vinculoId = numeroPositivo(payload, "vinculoId");
        long contaId = numeroPositivo(payload, "contaId");
        String finalidade = texto(payload, "finalidade");
        String destinatario = texto(payload, "destinatario");
        String titulo = texto(payload, "titulo");
        String textoMensagem = texto(payload, "mensagem");
        if (!FINALIDADES_OPERACIONAIS.contains(finalidade) || titulo.length() > 160
                || textoMensagem.length() > 1000
                || !tokens.hmac("OUTBOX_DESTINATARIO", destinatario).equals(evento.destinatarioDigest())) {
            throw new CargaInvalidaException(null);
        }
        validarEndereco(destinatario);
        validarEndereco(remetente);

        String emailAtual = jdbc.query("""
                SELECT c.email_normalizado
                FROM public.vinculos_portal v
                JOIN public.contas_portal c ON c.id=v.conta_id
                JOIN public.empresa e ON e.id=v.empresa_id
                WHERE v.id=? AND v.conta_id=? AND v.estado='ATIVO' AND c.estado='ATIVA' AND e.ativo
                """, (rs, row) -> rs.getString("email_normalizado"), vinculoId, contaId)
                .stream().findFirst().orElse(null);
        if (emailAtual == null || !emailAtual.equals(destinatario)
                || !preferenciaEmailHabilitada(contaId, finalidade)) return false;

        MimeMessage mensagem = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(mensagem, false, StandardCharsets.UTF_8.name());
        helper.setFrom(remetente);
        helper.setTo(emailAtual);
        helper.setSubject("Notificação da oficina");
        helper.setText(titulo + "\n\n" + textoMensagem, false);
        mensagem.setHeader("Message-ID", "<portal-outbox-" + evento.chaveIdempotencia().trim() + "@neritech.invalid>");
        mailSender.send(mensagem);
        return true;
    }

    private boolean preferenciaEmailHabilitada(long contaId, String finalidade) {
        Long quantidade = jdbc.queryForObject(
                "SELECT count(*) FROM public.preferencias_portal WHERE conta_id=?", Long.class, contaId);
        if (quantidade == null || quantidade == 0) return true;
        if (quantidade != 10) return false;
        Boolean habilitada = jdbc.queryForObject("""
                SELECT habilitada FROM public.preferencias_portal
                WHERE conta_id=? AND finalidade=? AND canal='EMAIL'
                """, Boolean.class, contaId, finalidade);
        return Boolean.TRUE.equals(habilitada);
    }

    private long numeroPositivo(JsonNode payload, String campo) {
        JsonNode valor = payload == null ? null : payload.get(campo);
        if (valor == null || !valor.isIntegralNumber() || !valor.canConvertToLong() || valor.longValue() < 1) {
            throw new CargaInvalidaException(null);
        }
        return valor.longValue();
    }

    private void cancelar(Evento evento, String codigo) {
        jdbc.update("""
                UPDATE public.outbox_portal
                SET estado='CANCELADA', processada_em=NULL, ultimo_erro_codigo=?
                WHERE id=? AND estado='PROCESSANDO'
                """, codigo, evento.id());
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
        return new Evento(rs.getLong("id"), rs.getString("chave_idempotencia"), rs.getString("tipo_evento"),
                rs.getString("destinatario_digest"), rs.getString("payload_cifrado"), rs.getInt("tentativas"));
    }

    private record Evento(long id, String chaveIdempotencia, String tipoEvento, String destinatarioDigest,
                          String payloadCifrado, int tentativas) { }

    private static final class CargaInvalidaException extends RuntimeException {
        private CargaInvalidaException(Throwable causa) { super("Payload do outbox inválido.", causa); }
    }
}
