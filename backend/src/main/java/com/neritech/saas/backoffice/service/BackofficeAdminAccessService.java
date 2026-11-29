package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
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
import java.util.List;

@Service
@RequiredArgsConstructor
public class BackofficeAdminAccessService {
    static final String SQL_ALVO_ATIVO = "select ativo from administradores_plataforma where id = ?";
    static final String SQL_ALVO_SUPERADMIN = "select exists (select 1 from administradores_perfis_backoffice ap join perfis_backoffice p on p.id = ap.perfil_id where ap.administrador_id = ? and p.codigo = 'SUPERADMINISTRADOR')";
    private final JdbcTemplate banco;
    private final BackofficeStepUpService stepUp;

    @Value("${neritech.backoffice.audit-hmac-chave:}")
    private String chaveAuditoria;

    @Transactional
    public void atualizarAcesso(long alvoId, boolean ativar, String justificativa,
            String senhaAtual, String codigoMfa, BackofficeIdentity administrador,
            String ip, String userAgent) {
        validar(alvoId, justificativa, senhaAtual, codigoMfa, administrador);
        if (alvoId == administrador.id()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Use a opção de sair para encerrar a própria sessão.");
        }
        stepUp.validar(administrador.id(), senhaAtual, codigoMfa);
        EstadoAlvo alvo = carregarAlvo(alvoId);
        if (alvo.ativo() == ativar) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    ativar ? "Este administrador já está ativo." : "Este administrador já está desativado.");
        }
        if (!ativar && alvo.superadministrador()) protegerUltimoSuperadministrador();

        int alterados = banco.update("update administradores_plataforma set ativo = ?, atualizado_em = current_timestamp where id = ? and ativo = ?",
                ativar, alvoId, !ativar);
        if (alterados != 1) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Administrador não encontrado.");
        if (!ativar) {
            banco.update("update sessoes_backoffice set revogada_em = current_timestamp where administrador_id = ? and revogada_em is null",
                    alvoId);
        }
        auditar(alvoId, ativar ? "REATIVAR_ADMINISTRADOR" : "DESATIVAR_ADMINISTRADOR",
                justificativa, administrador.id(), ip, userAgent);
    }

    private void validar(long alvoId, String justificativa, String senhaAtual, String codigoMfa,
                         BackofficeIdentity administrador) {
        if (alvoId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de administrador inválido.");
        if (administrador == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão administrativa inválida.");
        if (administrador.permissoes() == null || !administrador.permissoes().contains("usuarios.editar")) {
            throw new AccessDeniedException("A permissão de administração de usuários é obrigatória.");
        }
        if (justificativa == null || justificativa.trim().length() < 10 || justificativa.trim().length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma justificativa entre 10 e 1000 caracteres.");
        }
        if (senhaAtual == null || senhaAtual.isBlank() || senhaAtual.length() > 128
                || codigoMfa == null || !codigoMfa.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe sua senha atual e um código MFA de seis dígitos.");
        }
    }

    private EstadoAlvo carregarAlvo(long alvoId) {
        try {
            Boolean ativo = banco.queryForObject(SQL_ALVO_ATIVO, Boolean.class, alvoId);
            Boolean superadministrador = banco.queryForObject(SQL_ALVO_SUPERADMIN, Boolean.class, alvoId);
            return new EstadoAlvo(Boolean.TRUE.equals(ativo), Boolean.TRUE.equals(superadministrador));
        } catch (org.springframework.dao.EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Administrador não encontrado.");
        }
    }

    private void protegerUltimoSuperadministrador() {
        List<Long> superadministradoresAtivos = banco.queryForList("""
                select a.id from administradores_plataforma a
                where a.ativo = true and exists (
                    select 1 from administradores_perfis_backoffice ap
                    join perfis_backoffice p on p.id = ap.perfil_id
                    where ap.administrador_id = a.id and p.codigo = 'SUPERADMINISTRADOR'
                ) order by a.id for update
                """, Long.class);
        if (superadministradoresAtivos.size() <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O último superadministrador ativo não pode ser desativado.");
        }
    }

    private void auditar(long alvoId, String acao, String justificativa, long administradorId,
                         String ip, String userAgent) {
        banco.update("""
                insert into auditoria_backoffice
                    (administrador_id, acao, recurso, recurso_id, resultado, justificativa, ip_hmac, user_agent)
                values (?, ?, 'ADMINISTRADOR', ?, 'SUCESSO', ?, ?, ?)
                """, administradorId, acao, Long.toString(alvoId), justificativa.trim(), hmacIp(ip),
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

    private record EstadoAlvo(boolean ativo, boolean superadministrador) {}
}
