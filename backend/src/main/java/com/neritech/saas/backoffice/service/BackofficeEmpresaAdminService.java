package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
public class BackofficeEmpresaAdminService {
    private final JdbcTemplate banco;
    @Value("${neritech.backoffice.audit-hmac-chave:}")
    private String chaveAuditoria;

    @Transactional
    public void atualizarBloqueio(long empresaId, boolean bloquear, String justificativa, BackofficeIdentity administrador,
                                  String ip, String userAgent) {
        if (empresaId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de empresa inválido.");
        if (justificativa == null || justificativa.trim().length() < 10 || justificativa.trim().length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma justificativa entre 10 e 1000 caracteres.");
        }

        Boolean bloqueioAtual;
        try {
            bloqueioAtual = banco.queryForObject(
                    "select bloqueio_comercial_admin from empresa where id = ? for update", Boolean.class, empresaId);
        } catch (org.springframework.dao.EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Empresa não encontrada.");
        }
        if (bloqueioAtual == bloquear) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    bloquear ? "A empresa já está com bloqueio administrativo." : "A empresa não possui bloqueio administrativo.");
        }

        banco.update("update empresa set bloqueio_comercial_admin = ? where id = ?", bloquear, empresaId);
        banco.update("""
                insert into auditoria_backoffice (administrador_id, acao, recurso, recurso_id, resultado, justificativa, ip_hmac, user_agent)
                values (?, ?, 'EMPRESA', ?, 'SUCESSO', ?, ?, ?)
                """, administrador.id(), bloquear ? "BLOQUEAR_ACESSO_COMERCIAL" : "LIBERAR_ACESSO_COMERCIAL",
                Long.toString(empresaId), justificativa.trim(), hmacIp(ip),
                userAgent == null ? null : userAgent.substring(0, Math.min(userAgent.length(), 300)));
    }

    private String hmacIp(String ip) {
        if (ip == null || ip.isBlank() || chaveAuditoria == null
                || chaveAuditoria.getBytes(StandardCharsets.UTF_8).length < 32) return null;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(chaveAuditoria.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(ip.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return null;
        }
    }
}
