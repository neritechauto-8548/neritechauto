package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeSessaoAdministrador;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BackofficeSessoesAdministradorService {
    private final JdbcTemplate banco;
    private final BackofficeStepUpService stepUp;

    @Transactional(readOnly = true)
    public List<BackofficeSessaoAdministrador> listar(long administradorId) {
        validarId(administradorId);
        if (!Boolean.TRUE.equals(banco.queryForObject(
                "select exists(select 1 from administradores_plataforma where id = ?)", Boolean.class, administradorId))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Administrador não encontrado.");
        }
        return banco.query("""
                select id, criada_em, ultimo_uso_em, expira_em,
                       (revogada_em is null and expira_em > current_timestamp) as ativa
                from sessoes_backoffice where administrador_id = ?
                order by criada_em desc, id desc limit 100
                """, (rs, row) -> new BackofficeSessaoAdministrador(rs.getObject("id", UUID.class),
                dataHora(rs.getTimestamp("criada_em")), dataHora(rs.getTimestamp("ultimo_uso_em")),
                dataHora(rs.getTimestamp("expira_em")), rs.getBoolean("ativa")), administradorId);
    }

    @Transactional
    public void revogar(long administradorId, UUID sessaoId, String justificativa,
                        String senhaAtual, String codigoMfa, BackofficeIdentity administrador) {
        validarId(administradorId);
        if (administrador == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão administrativa inválida.");
        if (administrador.permissoes() == null || !administrador.permissoes().contains("usuarios.editar")) {
            throw new AccessDeniedException("A permissão de administração de usuários é obrigatória.");
        }
        if (administradorId == administrador.id()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Use a opção de sair para encerrar a própria sessão administrativa.");
        }
        String motivo = justificativa == null ? "" : justificativa.trim();
        if (motivo.length() < 10 || motivo.length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma justificativa entre 10 e 1000 caracteres.");
        }
        if (sessaoId == null || senhaAtual == null || senhaAtual.isBlank() || senhaAtual.length() > 128
                || codigoMfa == null || !codigoMfa.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Informe a sessão, sua senha atual e um código MFA de seis dígitos.");
        }

        SessaoEstado sessao;
        try {
            sessao = banco.queryForObject("""
                    select (revogada_em is null and expira_em > current_timestamp) as ativa
                    from sessoes_backoffice where id = ? and administrador_id = ? for update
                    """, (rs, row) -> new SessaoEstado(rs.getBoolean("ativa")), sessaoId, administradorId);
        } catch (EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Sessão não encontrada para esta conta.");
        }
        if (!sessao.ativa()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A sessão já está revogada ou expirada.");
        }

        stepUp.validar(administrador.id(), senhaAtual, codigoMfa);
        int atualizadas = banco.update("""
                update sessoes_backoffice set revogada_em = current_timestamp
                where id = ? and administrador_id = ? and revogada_em is null and expira_em > current_timestamp
                """, sessaoId, administradorId);
        if (atualizadas != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A sessão foi alterada. Atualize os dados e tente novamente.");
        }
        banco.update("""
                insert into auditoria_backoffice (administrador_id, acao, recurso, recurso_id, resultado, justificativa)
                values (?, 'REVOGAR_SESSAO_ADMINISTRADOR', 'SESSAO', ?, 'SUCESSO', ?)
                """, administrador.id(), sessaoId.toString(), motivo);
    }

    private void validarId(long id) {
        if (id <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de administrador inválido.");
    }

    private LocalDateTime dataHora(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
    private record SessaoEstado(boolean ativa) {}
}
