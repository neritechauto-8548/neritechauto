package com.neritech.saas.trial.service;

import com.neritech.saas.util.DocumentoValidator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.UUID;

/** Única porta de decisão e registro de elegibilidade para o trial de 14 dias. */
@Service
@RequiredArgsConstructor
@Slf4j
public class ElegibilidadeTesteService {
    private final JdbcTemplate jdbc;
    private final DocumentoSegurancaService protecao;

    public record Documentos(String cpfResponsavel, String cnpjOficina) {}

    @Transactional(readOnly = true)
    public void verificar(Documentos documentos) {
        String cpf = normalizar(documentos.cpfResponsavel());
        String cnpj = documentos.cnpjOficina() == null || documentos.cnpjOficina().isBlank()
                ? null : normalizar(documentos.cnpjOficina());
        if ((cnpj == null || !cpf.isBlank()) && !DocumentoValidator.isValidCpf(cpf)) {
            throw new IllegalArgumentException("CPF do responsável inválido.");
        }
        if (cnpj != null && !DocumentoValidator.isValidCnpj(cnpj)) throw new IllegalArgumentException("CNPJ da oficina inválido.");
        String cpfHmac = cpf.isBlank() ? null : protecao.hmac("CPF_RESPONSAVEL", cpf);
        String cnpjHmac = cnpj == null ? null : protecao.hmac("CNPJ_OFICINA", cnpj);
        Boolean duplicate = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM historico_testes h
                    WHERE h.tipo_concessao = 'PADRAO'
                      AND (h.responsavel_cpf_hmac = ? OR h.oficina_cnpj_hmac = ?)
                    UNION ALL
                    SELECT 1 FROM identidade_empresa i
                    WHERE (i.tipo_documento = 'CPF_RESPONSAVEL' AND i.documento_hmac = ?)
                       OR (i.tipo_documento = 'CNPJ_OFICINA' AND i.documento_hmac = ?)
                    UNION ALL
                    SELECT 1 FROM empresa e JOIN assinaturas_empresas a ON a.empresa_id = e.id
                    WHERE a.status = 'TESTE' AND (
                        upper(regexp_replace(coalesce(e.cnpj, ''), '[^a-zA-Z0-9]', '', 'g')) = ?
                        OR upper(regexp_replace(coalesce(e.cnpj, ''), '[^a-zA-Z0-9]', '', 'g')) = ?
                    )
                )
                """, Boolean.class, cpfHmac, cnpjHmac, cpfHmac, cnpjHmac,
                cpf.isBlank() ? null : cpf, cnpj);
        if (Boolean.TRUE.equals(duplicate)) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Não foi possível conceder o teste automaticamente. Recupere sua conta ou solicite análise.");
    }

    @Transactional
    public void registrarConcessao(Documentos documentos, Long empresaId, Long usuarioId) {
        String cpf = normalizar(documentos.cpfResponsavel());
        String cnpj = documentos.cnpjOficina() == null || documentos.cnpjOficina().isBlank()
                ? null : normalizar(documentos.cnpjOficina());
        String cpfHmac = cpf.isBlank() ? null : protecao.hmac("CPF_RESPONSAVEL", cpf);
        String cnpjHmac = cnpj == null ? null : protecao.hmac("CNPJ_OFICINA", cnpj);
        jdbc.update("""
                INSERT INTO historico_testes
                    (empresa_id, responsavel_cpf_hmac, oficina_cnpj_hmac, tipo_concessao, status,
                     iniciado_em, termina_em, chave_solicitacao)
                VALUES (?, ?, ?, 'PADRAO', 'ATIVO', CURRENT_TIMESTAMP,
                        CURRENT_TIMESTAMP + INTERVAL '14 days', ?)
                """, empresaId, cpfHmac, cnpjHmac, UUID.randomUUID());
        if (cpfHmac != null) {
            jdbc.update("""
                    INSERT INTO identidade_empresa (empresa_id, usuario_id, tipo_documento, documento_hmac, documento_cifrado)
                    VALUES (?, ?, 'CPF_RESPONSAVEL', ?, ?)
                    """, empresaId, usuarioId, cpfHmac, protecao.cifrar(cpf));
        }
        if (cnpj != null) {
            jdbc.update("""
                    INSERT INTO identidade_empresa (empresa_id, usuario_id, tipo_documento, documento_hmac, documento_cifrado)
                    VALUES (?, ?, 'CNPJ_OFICINA', ?, ?)
                    """, empresaId, usuarioId, cnpjHmac, protecao.cifrar(cnpj));
        }
    }

    @Transactional(readOnly = true)
    public String buscarCpfDoCadastro(Long empresaId) {
        String documentoCifrado = jdbc.queryForList("""
                SELECT i.documento_cifrado
                FROM historico_testes h
                JOIN identidade_empresa i ON i.empresa_id = h.empresa_id
                    AND i.documento_hmac = h.responsavel_cpf_hmac
                WHERE h.empresa_id = ?
                  AND h.tipo_concessao = 'PADRAO'
                  AND h.oficina_cnpj_hmac IS NULL
                  AND i.tipo_documento = 'CPF_RESPONSAVEL'
                  AND i.documento_cifrado IS NOT NULL
                ORDER BY h.id, i.id
                LIMIT 1
                """, String.class, empresaId).stream().findFirst().orElse(null);
        if (documentoCifrado == null) return null;
        try {
            return protecao.decifrar(documentoCifrado);
        } catch (ResponseStatusException erro) {
            if (erro.getStatusCode() != HttpStatus.SERVICE_UNAVAILABLE) throw erro;
            log.warn("CPF legado indisponível no cadastro da empresa {}", empresaId);
            return null;
        }
    }

    @Transactional
    public void autorizarExcecao(Documentos documentos, Long empresaId, Long usuarioId,
            String justificativa, Authentication actor) {
        if (actor == null || actor.getAuthorities().stream().noneMatch(a -> "ADMIN_PLATAFORMA".equals(a.getAuthority()))) {
            throw new AccessDeniedException("Somente administração da plataforma pode conceder uma exceção.");
        }
        if (justificativa == null || justificativa.trim().length() < 10) {
            throw new IllegalArgumentException("Informe uma justificativa com pelo menos 10 caracteres.");
        }
        String cpf = documentos.cpfResponsavel() == null || documentos.cpfResponsavel().isBlank()
                ? null : normalizar(documentos.cpfResponsavel());
        String cnpj = documentos.cnpjOficina() == null || documentos.cnpjOficina().isBlank()
                ? null : normalizar(documentos.cnpjOficina());
        if ((cpf == null && cnpj == null) || (cpf != null && !DocumentoValidator.isValidCpf(cpf))
                || (cnpj != null && !DocumentoValidator.isValidCnpj(cnpj))) {
            throw new IllegalArgumentException("Documento inválido.");
        }
        jdbc.update("""
                INSERT INTO historico_testes
                    (empresa_id, responsavel_cpf_hmac, oficina_cnpj_hmac, tipo_concessao, status,
                     iniciado_em, termina_em, justificativa, concedido_por, chave_solicitacao)
                VALUES (?, ?, ?, 'EXCECAO', 'ATIVO', CURRENT_TIMESTAMP,
                        CURRENT_TIMESTAMP + INTERVAL '14 days', ?, ?, ?)
                """, empresaId, cpf == null ? null : protecao.hmac("CPF_RESPONSAVEL", cpf),
                cnpj == null ? null : protecao.hmac("CNPJ_OFICINA", cnpj), justificativa.trim(), usuarioId, UUID.randomUUID());
        int atualizadas = jdbc.update("""
                UPDATE assinaturas_empresas SET status = 'TESTE', data_inicio = CURRENT_DATE,
                    data_fim = CURRENT_DATE + 14, trial_ends_at = CURRENT_TIMESTAMP + INTERVAL '14 days',
                    data_cancelamento = NULL, subscription_ends_at = NULL
                WHERE id = (SELECT id FROM assinaturas_empresas WHERE empresa_id = ?
                    ORDER BY data_fim DESC, id DESC LIMIT 1)
                    AND stripe_subscription_id IS NULL
                """, empresaId);
        if (atualizadas != 1) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "A empresa não possui uma assinatura que permita conceder teste excepcional.");
        jdbc.update("""
                INSERT INTO historico_assinaturas (empresa_id, status_anterior, status_novo, ator_id, origem)
                VALUES (?, 'EXPIRADO', 'TESTE', ?, 'ADMIN')
                """, empresaId, usuarioId);
        jdbc.update("""
                INSERT INTO auditoria_assinaturas (empresa_id, usuario_id, acao, justificativa, resultado)
                VALUES (?, ?, 'CONCEDER_TRIAL_EXCECAO', ?, 'SUCESSO')
                """, empresaId, usuarioId, justificativa.trim());
        String cpfHmac = protecao.hmac("CPF_RESPONSAVEL", cpf);
        jdbc.update("""
                INSERT INTO identidade_empresa (empresa_id, usuario_id, tipo_documento, documento_hmac, documento_cifrado)
                VALUES (?, ?, 'CPF_RESPONSAVEL', ?, ?)
                """, empresaId, usuarioId, cpfHmac, protecao.cifrar(cpf));
        if (cnpj != null) {
            jdbc.update("""
                    INSERT INTO identidade_empresa (empresa_id, usuario_id, tipo_documento, documento_hmac, documento_cifrado)
                    VALUES (?, ?, 'CNPJ_OFICINA', ?, ?)
                    """, empresaId, usuarioId, protecao.hmac("CNPJ_OFICINA", cnpj), protecao.cifrar(cnpj));
        }
    }

    @Transactional
    public void autorizarExcecaoDaEmpresa(Long empresaId, Long usuarioId, String justificativa, Authentication actor) {
        var registros = jdbc.queryForList("""
                SELECT tipo_documento, documento_cifrado FROM identidade_empresa
                WHERE empresa_id = ? ORDER BY id DESC
                """, empresaId);
        String cpf = registros.stream().filter(r -> "CPF_RESPONSAVEL".equals(r.get("tipo_documento")))
                .map(r -> r.get("documento_cifrado")).filter(java.util.Objects::nonNull).map(Object::toString)
                .findFirst().map(protecao::decifrar).orElse(null);
        String cnpj = registros.stream().filter(r -> "CNPJ_OFICINA".equals(r.get("tipo_documento")))
                .map(r -> r.get("documento_cifrado")).filter(java.util.Objects::nonNull).map(Object::toString)
                .findFirst().map(protecao::decifrar).orElse(null);
        if (cpf == null && cnpj == null) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "A identidade da empresa não está disponível para uma exceção segura.");
        autorizarExcecao(new Documentos(cpf, cnpj), empresaId, usuarioId, justificativa, actor);
    }

    private String normalizar(String valor) {
        if (valor == null) return "";
        return valor.replaceAll("[^a-zA-Z0-9]", "").toUpperCase(java.util.Locale.ROOT);
    }
}
