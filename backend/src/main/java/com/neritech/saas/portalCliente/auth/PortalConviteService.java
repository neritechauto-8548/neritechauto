package com.neritech.saas.portalCliente.auth;

import com.neritech.saas.common.audit.AuthenticatedActor;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.trial.service.DocumentoSegurancaService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class PortalConviteService {
    private final JdbcTemplate jdbc;
    private final PortalTokens tokens;
    private final PortalOutboxService outbox;
    private final PortalAuthService authService;
    private final PasswordEncoder senhaEncoder;
    private final long validadeHoras;
    private final String portalUrl;

    public PortalConviteService(JdbcTemplate jdbc, PortalTokens tokens, PortalOutboxService outbox,
                                PortalAuthService authService,
                                @Qualifier("portalPasswordEncoder") PasswordEncoder senhaEncoder,
                                @Value("${neritech.portal.convite.validade-horas:72}") long validadeHoras,
                                @Value("${neritech.portal.url-base:http://localhost:3001}") String portalUrl) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.outbox = outbox;
        this.authService = authService;
        this.senhaEncoder = senhaEncoder;
        this.validadeHoras = Math.max(1, validadeHoras);
        this.portalUrl = portalUrl.replaceAll("/+$", "");
    }

    @Transactional
    public PortalConviteCriadoResposta criar(Long clienteId, PortalConviteCriarRequest request) {
        Long empresaId = TenantContext.getCurrentTenant();
        if (empresaId == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Sessão sem empresa validada.");
        Long atorId = obterAtorId(empresaId);

        ClienteLinha cliente = jdbc.query("""
                SELECT id, email, versao FROM public.cliente
                WHERE id = ? AND empresa_id = ? FOR UPDATE
                """, (rs, row) -> new ClienteLinha(rs.getLong("id"), rs.getString("email"), rs.getInt("versao")),
                clienteId, empresaId).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cliente não encontrado."));
        if (!cliente.versao().equals(request.versaoCadastro())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O cadastro do cliente mudou; atualize os dados antes de convidar.");
        }
        String email = normalizar(request.email());
        if (cliente.email() == null || !email.equals(normalizar(cliente.email()))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "O e-mail precisa corresponder ao contato principal confirmado no cadastro do cliente.");
        }

        String estadoConta = jdbc.query("SELECT estado FROM public.contas_portal WHERE email_normalizado = ?",
                rs -> rs.next() ? rs.getString(1) : null, email);
        if (estadoConta != null && !"ATIVA".equals(estadoConta)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A conta associada não está disponível para novo vínculo.");
        }

        Long vinculoId = jdbc.query("""
                INSERT INTO public.vinculos_portal
                    (empresa_id, cliente_id, email_destino_normalizado, estado, autorizado_por, autorizado_em)
                VALUES (?, ?, ?, 'PENDENTE_ACEITE', ?, CURRENT_TIMESTAMP)
                ON CONFLICT (empresa_id, cliente_id, email_destino_normalizado)
                    WHERE estado IN ('PENDENTE_ACEITE', 'ATIVO', 'SUSPENSO') DO NOTHING
                RETURNING id
                """, rs -> rs.next() ? rs.getLong(1) : null, empresaId, cliente.id(), email, atorId);
        if (vinculoId == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe um vínculo ativo ou convite pendente para este cliente e e-mail.");
        }

        String finalidade = estadoConta == null ? "ATIVACAO" : "ACEITE_VINCULO";
        jdbc.update("""
                UPDATE public.convites_portal SET estado = 'REVOGADO', revogado_em = CURRENT_TIMESTAMP
                WHERE vinculo_id = ? AND finalidade = ? AND estado = 'EMITIDO'
                """, vinculoId, finalidade);

        String token = tokens.gerar();
        Instant expiraEm = Instant.now().plusSeconds(validadeHoras * 3600);
        Long conviteId = jdbc.queryForObject("""
                INSERT INTO public.convites_portal
                    (vinculo_id, finalidade, destinatario_normalizado, token_digest, estado,
                     emitido_por, emitido_em, expira_em)
                VALUES (?, ?, ?, ?, 'EMITIDO', ?, CURRENT_TIMESTAMP, ?)
                RETURNING id
                """, Long.class, vinculoId, finalidade, email, tokens.digest(token), atorId,
                Timestamp.from(expiraEm));

        outbox.enfileirarConvite(conviteId, email, portalUrl + "/convite#token=" + token);
        jdbc.update("""
                INSERT INTO public.auditoria_portal
                    (vinculo_id, empresa_id, ator_tipo, ator_id, acao, resultado, criado_em)
                VALUES (?, ?, 'COLABORADOR', ?, 'CONVITE_EMITIDO', 'SUCESSO', CURRENT_TIMESTAMP)
                """, vinculoId, empresaId, atorId);
        return new PortalConviteCriadoResposta(Long.toString(vinculoId), "PENDENTE_ACEITE", expiraEm,
                "PENDENTE_ENVIO");
    }

    @Transactional(readOnly = true)
    public List<PortalVinculoResposta> listar(Long clienteId) {
        Long empresaId = TenantContext.getCurrentTenant();
        if (empresaId == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Sessão sem empresa validada.");
        boolean existe = Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM public.cliente WHERE id = ? AND empresa_id = ?)",
                Boolean.class, clienteId, empresaId));
        if (!existe) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cliente não encontrado.");
        return jdbc.query("""
                SELECT id::text, email_destino_normalizado, estado, autorizado_em, aceito_em, revogado_em
                FROM public.vinculos_portal WHERE empresa_id = ? AND cliente_id = ? ORDER BY id DESC
                """, (rs, row) -> new PortalVinculoResposta(rs.getString(1), rs.getString(2), rs.getString(3),
                rs.getTimestamp(4).toInstant(), rs.getTimestamp(5) == null ? null : rs.getTimestamp(5).toInstant(),
                rs.getTimestamp(6) == null ? null : rs.getTimestamp(6).toInstant()), empresaId, clienteId);
    }

    @Transactional
    public PortalConviteValidadoResposta validar(String token) {
        ConviteLinha convite = obterConvite(token, true);
        validarPendente(convite);
        String estadoConta = jdbc.query("SELECT estado FROM public.contas_portal WHERE email_normalizado = ?",
                rs -> rs.next() ? rs.getString(1) : null, convite.destinatario());
        String modo = convite.finalidade().equals("ATIVACAO") && estadoConta == null ? "ATIVAR" : "AUTENTICAR";
        return new PortalConviteValidadoResposta(modo, convite.expiraEm());
    }

    @Transactional
    public PortalLoginServidorResposta ativar(PortalAtivacaoRequest request) {
        ConviteLinha convite = obterConvite(request.token(), true);
        validarPendente(convite);
        if (!"ATIVACAO".equals(convite.finalidade())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este convite deve ser aceito com uma conta existente.");
        }
        String estadoConta = jdbc.query("SELECT estado FROM public.contas_portal WHERE email_normalizado = ? FOR UPDATE",
                rs -> rs.next() ? rs.getString(1) : null, convite.destinatario());
        if (estadoConta != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe uma conta para este e-mail; entre e aceite o vínculo.");
        }
        Long contaId = jdbc.query("""
                INSERT INTO public.contas_portal
                    (email_normalizado, nome, senha_hash, estado, email_verificado_em, criada_em, atualizada_em)
                VALUES (?, ?, ?, 'ATIVA', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON CONFLICT (email_normalizado) DO NOTHING
                RETURNING id
                """, rs -> rs.next() ? rs.getLong(1) : null, convite.destinatario(), request.nome().trim(),
                senhaEncoder.encode(request.senha()));
        if (contaId == null) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Já existe uma conta para este e-mail; entre e aceite o vínculo.");
        ativarVinculo(convite, contaId);
        consumir(convite);
        registrarAuditoria(contaId, convite.vinculoId(), "CONTA_ATIVADA", "SUCESSO");
        return authService.criarSessaoPorConta(contaId);
    }

    @Transactional
    public void aceitar(String token, PortalPrincipal principal) {
        ConviteLinha convite = obterConvite(token, true);
        validarPendente(convite);
        String emailConta = jdbc.queryForObject("SELECT email_normalizado FROM public.contas_portal WHERE id = ? AND estado = 'ATIVA'",
                String.class, principal.contaId());
        if (!emailConta.equals(convite.destinatario())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "O convite foi enviado para outra identidade.");
        }
        ativarVinculo(convite, principal.contaId());
        consumir(convite);
        registrarAuditoria(principal.contaId(), convite.vinculoId(), "VINCULO_ACEITO", "SUCESSO");
    }

    @Transactional
    public PortalVinculoResposta alterarEstado(Long clienteId, Long vinculoId, PortalVinculoEstadoRequest request) {
        Long empresaId = TenantContext.getCurrentTenant();
        if (empresaId == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Sessão sem empresa validada.");
        Long atorId = obterAtorId(empresaId);
        VinculoLinha vinculo = jdbc.query("""
                SELECT id, empresa_id, cliente_id, email_destino_normalizado, estado, autorizado_em,
                       aceito_em, revogado_em, suspenso_em, conta_id
                FROM public.vinculos_portal
                WHERE id = ? AND cliente_id = ? AND empresa_id = ? FOR UPDATE
                """, (rs, row) -> new VinculoLinha(rs.getLong("id"), rs.getLong("empresa_id"),
                rs.getLong("cliente_id"), rs.getString("email_destino_normalizado"), rs.getString("estado"),
                rs.getTimestamp("autorizado_em").toInstant(),
                rs.getTimestamp("aceito_em") == null ? null : rs.getTimestamp("aceito_em").toInstant(),
                rs.getTimestamp("revogado_em") == null ? null : rs.getTimestamp("revogado_em").toInstant(),
                rs.getTimestamp("suspenso_em") == null ? null : rs.getTimestamp("suspenso_em").toInstant(),
                rs.getObject("conta_id", Long.class)), vinculoId, clienteId, empresaId).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vínculo não encontrado."));

        String novoEstado = request.estado();
        if (novoEstado.equals(vinculo.estado())) return resposta(vinculo);
        if ("REVOGADO".equals(vinculo.estado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Um vínculo revogado exige um novo convite.");
        }
        if ("SUSPENSO".equals(novoEstado) && !"ATIVO".equals(vinculo.estado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Somente um vínculo ativo pode ser suspenso.");
        }
        if ("ATIVO".equals(novoEstado) && !"SUSPENSO".equals(vinculo.estado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Somente um vínculo suspenso pode ser reativado.");
        }
        if ("REVOGADO".equals(novoEstado) && (request.motivo() == null || request.motivo().isBlank())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe o motivo da revogação.");
        }

        if ("REVOGADO".equals(novoEstado)) {
            jdbc.update("""
                    UPDATE public.vinculos_portal SET estado='REVOGADO', revogado_em=CURRENT_TIMESTAMP,
                        motivo_revogacao=?, suspenso_em=NULL, versao=versao+1 WHERE id=?
                    """, request.motivo().trim(), vinculoId);
            jdbc.update("""
                    UPDATE public.convites_portal SET estado='REVOGADO', revogado_em=CURRENT_TIMESTAMP
                    WHERE vinculo_id=? AND estado='EMITIDO'
                    """, vinculoId);
        } else {
            jdbc.update("""
                    UPDATE public.vinculos_portal SET estado=?,
                        suspenso_em=CASE WHEN ?='SUSPENSO' THEN CURRENT_TIMESTAMP ELSE NULL END,
                        revogado_em=NULL, versao=versao+1 WHERE id=?
                    """, novoEstado, novoEstado, vinculoId);
        }
        jdbc.update("""
                INSERT INTO public.auditoria_portal
                    (conta_id, vinculo_id, empresa_id, ator_tipo, ator_id, acao, resultado, criado_em)
                VALUES (?, ?, ?, 'COLABORADOR', ?, ?, 'SUCESSO', CURRENT_TIMESTAMP)
                """, vinculo.contaId(), vinculoId, empresaId, atorId, "VINCULO_" + novoEstado);
        return new PortalVinculoResposta(Long.toString(vinculoId), vinculo.email(), novoEstado,
                vinculo.autorizadoEm(), vinculo.aceitoEm(), "REVOGADO".equals(novoEstado) ? Instant.now() : null);
    }

    private PortalVinculoResposta resposta(VinculoLinha vinculo) {
        return new PortalVinculoResposta(Long.toString(vinculo.id()), vinculo.email(), vinculo.estado(),
                vinculo.autorizadoEm(), vinculo.aceitoEm(), vinculo.revogadoEm());
    }

    private ConviteLinha obterConvite(String token, boolean bloquear) {
        if (token == null || token.length() < 32 || token.length() > 256) {
            throw new ResponseStatusException(HttpStatus.GONE, "Convite inválido ou expirado.");
        }
        String sql = """
                SELECT cv.id, cv.vinculo_id, cv.finalidade, cv.destinatario_normalizado, cv.estado,
                       cv.expira_em, v.estado AS estado_vinculo, v.email_destino_normalizado
                FROM public.convites_portal cv
                JOIN public.vinculos_portal v ON v.id = cv.vinculo_id
                WHERE cv.token_digest = ?
                """ + (bloquear ? " FOR UPDATE OF cv, v" : "");
        return jdbc.query(sql, (rs, row) -> new ConviteLinha(rs.getLong("id"), rs.getLong("vinculo_id"),
                rs.getString("finalidade"), rs.getString("destinatario_normalizado"), rs.getString("estado"),
                rs.getTimestamp("expira_em").toInstant(), rs.getString("estado_vinculo"),
                rs.getString("email_destino_normalizado")), tokens.digest(token)).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.GONE, "Convite inválido ou expirado."));
    }

    private void validarPendente(ConviteLinha convite) {
        if (!"EMITIDO".equals(convite.estado()) || !"PENDENTE_ACEITE".equals(convite.estadoVinculo())
                || convite.expiraEm().isBefore(Instant.now())
                || !convite.destinatario().equals(convite.emailVinculo())) {
            throw new ResponseStatusException(HttpStatus.GONE, "Convite inválido ou expirado.");
        }
    }

    private void ativarVinculo(ConviteLinha convite, long contaId) {
        int atualizado = jdbc.update("""
                UPDATE public.vinculos_portal
                SET conta_id = ?, estado = 'ATIVO', aceito_em = CURRENT_TIMESTAMP,
                    suspenso_em = NULL, revogado_em = NULL, versao = versao + 1
                WHERE id = ? AND estado = 'PENDENTE_ACEITE' AND conta_id IS NULL
                """, contaId, convite.vinculoId());
        if (atualizado != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "O vínculo já foi consumido.");
    }

    private void consumir(ConviteLinha convite) {
        int atualizado = jdbc.update("""
                UPDATE public.convites_portal SET estado = 'CONSUMIDO', consumido_em = CURRENT_TIMESTAMP
                WHERE id = ? AND estado = 'EMITIDO' AND expira_em > CURRENT_TIMESTAMP
                """, convite.id());
        if (atualizado != 1) throw new ResponseStatusException(HttpStatus.GONE, "Convite inválido ou expirado.");
    }

    private Long obterAtorId(Long empresaId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        if (auth.getDetails() instanceof AuthenticatedActor ator) return ator.userId();
        Long atorId = jdbc.query("""
                SELECT id FROM public.usuarios
                WHERE empresa_id = ? AND lower(trim(email)) = lower(trim(?))
                  AND ativo = true AND bloqueado = false AND data_exclusao IS NULL
                """, rs -> rs.next() ? rs.getLong(1) : null, empresaId, auth.getName());
        if (atorId == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "A identidade autenticada não corresponde a um colaborador ativo desta empresa.");
        return atorId;
    }

    private void registrarAuditoria(Long contaId, Long vinculoId, String acao, String resultado) {
        jdbc.update("""
                INSERT INTO public.auditoria_portal (conta_id, vinculo_id, ator_tipo, ator_id, acao, resultado, criado_em)
                VALUES (?, ?, 'CLIENTE', ?, ?, ?, CURRENT_TIMESTAMP)
                """, contaId, vinculoId, contaId, acao, resultado);
    }

    private String normalizar(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private record ClienteLinha(long id, String email, Integer versao) {}
    private record VinculoLinha(long id, long empresaId, long clienteId, String email, String estado,
                                Instant autorizadoEm, Instant aceitoEm, Instant revogadoEm, Instant suspensoEm,
                                Long contaId) {}
    private record ConviteLinha(long id, long vinculoId, String finalidade, String destinatario, String estado,
                                Instant expiraEm, String estadoVinculo, String emailVinculo) {}
}
