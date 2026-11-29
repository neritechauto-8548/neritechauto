package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeEventoStripeFalha;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.empresa.service.StripeWebhookService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class BackofficeEventosStripeService {
    private static final Pattern EVENT_ID = Pattern.compile("^evt_[A-Za-z0-9]+$");
    private final JdbcTemplate banco;
    private final BackofficeStepUpService stepUp;
    private final StripeWebhookService webhook;

    public List<BackofficeEventoStripeFalha> listar(int limite) {
        int quantidade = Math.max(1, Math.min(100, limite));
        return banco.query("""
                select stripe_event_id, tipo_evento, objeto_id, tentativas, codigo_erro, recebido_em
                from eventos_stripe where estado_processamento = 'FALHA'
                order by recebido_em desc, id desc limit ?
                """, (rs, row) -> {
            Timestamp recebido = rs.getTimestamp("recebido_em");
            return new BackofficeEventoStripeFalha(rs.getString("stripe_event_id"), rs.getString("tipo_evento"),
                    rs.getString("objeto_id"), rs.getInt("tentativas"), rs.getString("codigo_erro"),
                    recebido == null ? null : recebido.toLocalDateTime());
        }, quantidade);
    }

    public void reprocessar(String eventId, String justificativa, String senhaAtual, String codigoMfa,
                            BackofficeIdentity administrador) {
        validar(eventId, justificativa, administrador);
        validarEventoEmFalha(eventId);
        stepUp.validar(administrador.id(), senhaAtual, codigoMfa);
        try {
            webhook.reprocessar(eventId);
            auditar(administrador, eventId, "SUCESSO", justificativa);
        } catch (RuntimeException falha) {
            auditar(administrador, eventId, "FALHA", justificativa);
            log.warn("Reprocessamento Stripe falhou no Backoffice (eventId={})", eventId);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "O provedor Stripe não confirmou o reprocessamento. O evento permanece disponível para nova tentativa.");
        }
    }

    private void validarEventoEmFalha(String eventId) {
        String estado;
        try {
            estado = banco.queryForObject("select estado_processamento from eventos_stripe where stripe_event_id=?", String.class, eventId);
        } catch (org.springframework.dao.EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Evento Stripe não encontrado.");
        }
        if (!"FALHA".equals(estado)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Somente eventos em falha podem ser reprocessados.");
    }

    private void validar(String eventId, String justificativa, BackofficeIdentity administrador) {
        if (administrador == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão administrativa inválida.");
        Set<String> permissoes = administrador.permissoes();
        if (permissoes == null || !permissoes.contains("assinaturas.editar")) {
            throw new AccessDeniedException("A permissão de administração de assinaturas é obrigatória.");
        }
        if (eventId == null || !EVENT_ID.matcher(eventId).matches()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de evento Stripe inválido.");
        if (justificativa == null || justificativa.trim().length() < 10 || justificativa.trim().length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma justificativa entre 10 e 1000 caracteres.");
        }
    }

    private void auditar(BackofficeIdentity administrador, String eventId, String resultado, String justificativa) {
        banco.update("""
                insert into auditoria_backoffice(administrador_id,acao,recurso,recurso_id,resultado,justificativa)
                values(?, 'REPROCESSAR_EVENTO_STRIPE', 'STRIPE_EVENTO', ?, ?, ?)
                """, administrador.id(), eventId, resultado, justificativa.trim());
    }
}
