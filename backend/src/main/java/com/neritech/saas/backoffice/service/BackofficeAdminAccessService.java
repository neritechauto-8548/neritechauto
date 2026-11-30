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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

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
        banco.queryForList("select id from administradores_plataforma order by id for update", Long.class);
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

    @Transactional(readOnly = true)
    public List<String> listarPerfisAlvo(long alvoId, BackofficeIdentity administrador) {
        validarAcessoPerfis(alvoId, administrador);
        carregarEstadoPerfis(alvoId);
        return listarPerfis(alvoId);
    }

    @Transactional
    public void atualizarPerfis(long alvoId, Set<String> perfisSolicitados, String justificativa,
            String senhaAtual, String codigoMfa, BackofficeIdentity administrador, String ip, String userAgent) {
        if (alvoId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de administrador inválido.");
        if (administrador == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão administrativa inválida.");
        validarAcessoPerfis(alvoId, administrador);
        if (alvoId == administrador.id()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não é permitido alterar os próprios perfis.");
        }
        String motivo = justificativa == null ? "" : justificativa.trim();
        if (motivo.length() < 10 || motivo.length() > 1000 || senhaAtual == null || senhaAtual.isBlank()
                || senhaAtual.length() > 128 || codigoMfa == null || !codigoMfa.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Informe justificativa, senha atual e um código MFA de seis dígitos.");
        }
        Set<String> novosPerfis = normalizarPerfis(perfisSolicitados);
        List<String> codigosOrdenados = novosPerfis.stream().sorted().toList();
        String placeholders = String.join(",", java.util.Collections.nCopies(codigosOrdenados.size(), "?"));
        List<String> existentes = banco.queryForList("select codigo from perfis_backoffice where codigo in (" + placeholders + ") order by codigo",
                String.class, codigosOrdenados.toArray());
        if (existentes.size() != novosPerfis.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Um ou mais perfis solicitados não existem.");
        }

        AlvoPerfis estadoInicial = carregarEstadoPerfis(alvoId);
        List<String> perfisAtuais = listarPerfis(alvoId);
        if (Set.copyOf(perfisAtuais).equals(novosPerfis)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O administrador já possui esses perfis.");
        }
        stepUp.validar(administrador.id(), senhaAtual, codigoMfa);

        // Serializa mudanças de perfis entre administradores para proteger o último superadministrador.
        banco.queryForList("select id from administradores_plataforma order by id for update", Long.class);
        AlvoPerfis estadoAtual = carregarEstadoPerfis(alvoId);
        List<String> perfisAtuaisBloqueados = listarPerfis(alvoId);
        if (!estadoInicial.equals(estadoAtual) || !perfisAtuais.equals(perfisAtuaisBloqueados)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Os acessos deste administrador mudaram. Atualize a tela e tente novamente.");
        }
        if (estadoAtual.ativo() && perfisAtuais.contains("SUPERADMINISTRADOR")
                && !novosPerfis.contains("SUPERADMINISTRADOR") && contarSuperadministradoresAtivos() <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O último superadministrador ativo não pode perder esse perfil.");
        }

        banco.update("delete from administradores_perfis_backoffice where administrador_id = ?", alvoId);
        for (String codigo : codigosOrdenados) {
            banco.update("""
                    insert into administradores_perfis_backoffice (administrador_id, perfil_id)
                    select ?, id from perfis_backoffice where codigo = ?
                    """, alvoId, codigo);
        }
        String resumo = "perfis anteriores=" + String.join(",", perfisAtuais)
                + "; novos perfis=" + String.join(",", codigosOrdenados);
        String justificativaAuditoria = motivo.substring(0, Math.max(0, Math.min(motivo.length(), 1000 - resumo.length() - 3)))
                + " | " + resumo;
        auditar(alvoId, "ALTERAR_PERFIS_ADMINISTRADOR", justificativaAuditoria,
                administrador.id(), ip, userAgent);
    }

    private Set<String> normalizarPerfis(Set<String> perfis) {
        if (perfis == null || perfis.isEmpty() || perfis.size() > 10) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecione entre 1 e 10 perfis.");
        }
        Set<String> normalizados = new LinkedHashSet<>();
        for (String perfil : perfis) {
            String codigo = perfil == null ? "" : perfil.trim();
            if (!codigo.matches("[A-Z][A-Z0-9_]{1,39}")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Código de perfil inválido.");
            }
            normalizados.add(codigo);
        }
        if (normalizados.size() != perfis.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A lista contém perfis repetidos.");
        }
        return Set.copyOf(normalizados);
    }

    private void validarAcessoPerfis(long alvoId, BackofficeIdentity administrador) {
        if (alvoId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de administrador inválido.");
        if (administrador == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão administrativa inválida.");
        if (administrador.perfis() == null || !administrador.perfis().contains("SUPERADMINISTRADOR")
                || administrador.permissoes() == null || !administrador.permissoes().contains("usuarios.editar")) {
            throw new AccessDeniedException("Somente um superadministrador pode administrar perfis de acesso.");
        }
    }

    private AlvoPerfis carregarEstadoPerfis(long alvoId) {
        try {
            Boolean ativo = banco.queryForObject("select ativo from administradores_plataforma where id = ?", Boolean.class, alvoId);
            return new AlvoPerfis(Boolean.TRUE.equals(ativo));
        } catch (org.springframework.dao.EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Administrador não encontrado.");
        }
    }

    private List<String> listarPerfis(long alvoId) {
        return banco.queryForList("""
                select p.codigo from administradores_perfis_backoffice ap
                join perfis_backoffice p on p.id = ap.perfil_id
                where ap.administrador_id = ? order by p.codigo
                """, String.class, alvoId);
    }

    private int contarSuperadministradoresAtivos() {
        Integer quantidade = banco.queryForObject("""
                select count(*) from administradores_plataforma a
                join administradores_perfis_backoffice ap on ap.administrador_id = a.id
                join perfis_backoffice p on p.id = ap.perfil_id
                where a.ativo = true and p.codigo = 'SUPERADMINISTRADOR'
                """, Integer.class);
        return quantidade == null ? 0 : quantidade;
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
    private record AlvoPerfis(boolean ativo) {}
}
