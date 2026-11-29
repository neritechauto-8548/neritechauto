package com.neritech.saas.empresa.service;

import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.trial.service.ElegibilidadeTesteService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AssinaturaAdministracaoService {
    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarioRepository;
    private final StripeWebhookService webhookService;
    private final ElegibilidadeTesteService elegibilidadeTesteService;

    @Transactional(readOnly = true)
    public List<Map<String,Object>> listarEmpresas(int limite) {
        int safeLimit = Math.max(1, Math.min(limite, 500));
        return jdbc.queryForList("""
                SELECT e.id AS empresa_id, e.nome_fantasia, e.tipo_pessoa,
                       p.nome AS plano, a.status AS status_assinatura, a.stripe_status,
                       a.data_inicio, a.data_fim, a.trial_ends_at, a.cancelamento_ao_fim_periodo,
                       e.isencao_cobranca_interna, e.bloqueio_comercial_admin
                FROM empresa e
                LEFT JOIN LATERAL (
                    SELECT ae.* FROM assinaturas_empresas ae
                    WHERE ae.empresa_id = e.id ORDER BY ae.data_fim DESC, ae.id DESC LIMIT 1
                ) a ON TRUE
                LEFT JOIN planos_assinatura p ON p.id = a.plano_id
                ORDER BY e.id DESC LIMIT ?
                """, safeLimit);
    }

    @Transactional(readOnly = true)
    public Map<String,Object> indicadores() {
        return jdbc.queryForMap("""
                SELECT COUNT(*) AS pagamentos_registrados,
                       COALESCE(SUM(valor) FILTER (WHERE status = 'PAGO'), 0) AS receita_confirmada,
                       COUNT(*) FILTER (WHERE status = 'PENDENTE') AS pagamentos_pendentes,
                       (SELECT COUNT(*) FROM empresa) AS empresas
                FROM pagamentos_assinaturas
                """);
    }

    public List<Map<String,Object>> falhasStripe(int limite) { return webhookService.falhasRecentes(limite); }
    public void reprocessarEvento(String eventId) { webhookService.reprocessar(eventId); }

    public void concederExcecaoTrial(Long empresaId, String justificativa, Authentication actor) {
        Long usuarioId = identificarActor(actor);
        elegibilidadeTesteService.autorizarExcecaoDaEmpresa(empresaId, usuarioId, justificativa, actor);
    }

    @Transactional
    public void suspender(Long empresaId, String justificativa, Authentication actor) {
        Long usuarioId = identificarActor(actor);
        validarJustificativa(justificativa);
        int changed = jdbc.update("UPDATE empresa SET bloqueio_comercial_admin = true WHERE id = ? AND bloqueio_comercial_admin = false", empresaId);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Empresa inexistente ou já suspensa.");
        auditar(empresaId, usuarioId, "SUSPENDER_ACESSO_COMERCIAL", justificativa);
    }

    @Transactional
    public void reativar(Long empresaId, String justificativa, Authentication actor) {
        Long usuarioId = identificarActor(actor);
        validarJustificativa(justificativa);
        int changed = jdbc.update("UPDATE empresa SET bloqueio_comercial_admin = false WHERE id = ? AND bloqueio_comercial_admin = true", empresaId);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Empresa inexistente ou sem suspensão administrativa.");
        auditar(empresaId, usuarioId, "REATIVAR_ACESSO_COMERCIAL", justificativa);
    }

    @Transactional
    public void configurarIsencao(Long empresaId, boolean isenta, String justificativa, Authentication actor) {
        Long usuarioId = identificarActor(actor);
        validarJustificativa(justificativa);
        int changed = jdbc.update("UPDATE empresa SET isencao_cobranca_interna = ? WHERE id = ? AND isencao_cobranca_interna <> ?",
                isenta, empresaId, isenta);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Empresa inexistente ou a isenção já possui este estado.");
        auditar(empresaId, usuarioId, isenta ? "CONCEDER_ISENCAO_INTERNA" : "REMOVER_ISENCAO_INTERNA", justificativa);
    }

    private Long identificarActor(Authentication actor) {
        if (actor == null || actor.getAuthorities().stream().noneMatch(a -> "ADMIN_PLATAFORMA".equals(a.getAuthority()))) {
            throw new AccessDeniedException("Somente administração da plataforma pode executar esta ação.");
        }
        return usuarioRepository.findByEmailIgnoreCase(actor.getName()).map(u -> u.getId()).orElse(null);
    }

    private void validarJustificativa(String justificativa) {
        if (justificativa == null || justificativa.trim().length() < 10 || justificativa.length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Informe uma justificativa entre 10 e 1000 caracteres.");
        }
    }

    private void auditar(Long empresaId, Long usuarioId, String acao, String justificativa) {
        jdbc.update("""
                INSERT INTO auditoria_assinaturas (empresa_id, usuario_id, acao, justificativa, resultado)
                VALUES (?, ?, ?, ?, 'SUCESSO')
                """, empresaId, usuarioId, acao, justificativa.trim());
    }
}
