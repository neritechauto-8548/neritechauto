package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.empresa.service.StripeAssinaturaService;
import com.stripe.exception.StripeException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
public class BackofficeAssinaturaAdminService {
    private final JdbcTemplate banco;
    private final StripeAssinaturaService assinaturaStripe;

    @Value("${neritech.backoffice.audit-hmac-chave:}")
    private String chaveAuditoria;

    @Transactional
    public void cancelarAoFimDoPeriodo(long empresaId, String justificativa, BackofficeIdentity administrador,
                                       String ip, String userAgent) {
        validar(empresaId, justificativa, administrador);
        bloquearAssinaturaDaEmpresa(empresaId);
        try {
            assinaturaStripe.cancelarAdministrativamente(empresaId);
        } catch (StripeException erro) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "O Stripe não confirmou o cancelamento agendado. Consulte o estado da assinatura antes de tentar novamente.", erro);
        }
        auditar(empresaId, "AGENDAR_CANCELAMENTO_ASSINATURA", justificativa, administrador, ip, userAgent);
    }

    @Transactional
    public void reativar(long empresaId, String justificativa, BackofficeIdentity administrador,
                         String ip, String userAgent) {
        validar(empresaId, justificativa, administrador);
        bloquearAssinaturaDaEmpresa(empresaId);
        try {
            assinaturaStripe.reativarAdministrativamente(empresaId);
        } catch (StripeException erro) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "O Stripe não confirmou a reativação. Consulte o estado da assinatura antes de tentar novamente.", erro);
        }
        auditar(empresaId, "REATIVAR_ASSINATURA", justificativa, administrador, ip, userAgent);
    }

    private void validar(long empresaId, String justificativa, BackofficeIdentity administrador) {
        if (empresaId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de empresa inválido.");
        if (administrador == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão administrativa inválida.");
        if (administrador.permissoes() == null || !administrador.permissoes().contains("assinaturas.editar")) {
            throw new AccessDeniedException("A permissão de administração de assinaturas é obrigatória.");
        }
        if (justificativa == null || justificativa.trim().length() < 10 || justificativa.trim().length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma justificativa entre 10 e 1000 caracteres.");
        }
    }

    private void bloquearAssinaturaDaEmpresa(long empresaId) {
        try {
            banco.queryForObject("""
                    select id from assinaturas_empresas
                    where empresa_id = ? order by data_fim desc, id desc limit 1
                    """, Long.class, empresaId);
        } catch (org.springframework.dao.EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Esta empresa ainda não possui assinatura.");
        }
    }

    private void auditar(long empresaId, String acao, String justificativa, BackofficeIdentity administrador,
                        String ip, String userAgent) {
        banco.update("""
                insert into auditoria_backoffice
                    (administrador_id, acao, recurso, recurso_id, resultado, justificativa, ip_hmac, user_agent)
                values (?, ?, 'ASSINATURA', ?, 'SUCESSO', ?, ?, ?)
                """, administrador.id(), acao, Long.toString(empresaId), justificativa.trim(), hmacIp(ip),
                userAgent == null ? null : userAgent.substring(0, Math.min(userAgent.length(), 300)));
    }

    private String hmacIp(String ip) {
        if (ip == null || ip.isBlank() || chaveAuditoria == null
                || chaveAuditoria.getBytes(StandardCharsets.UTF_8).length < 32) return null;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(chaveAuditoria.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(ip.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception erro) {
            return null;
        }
    }
}
