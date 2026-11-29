package com.neritech.saas.empresa.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.domain.AssinaturaEmpresa;
import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import com.neritech.saas.empresa.dto.AssinaturaDTO;
import com.neritech.saas.empresa.dto.PlanoAssinaturaResponse;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.trial.service.TrialPolicy;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AssinaturaService {
    private final AssinaturaEmpresaRepository assinaturaRepository;
    private final PlanoAssinaturaRepository planoRepository;
    private final PlanoAssinaturaService planoAssinaturaService;
    private final JdbcTemplate jdbc;
    private final StripeCheckoutService checkoutService;
    private final StripePortalService portalService;
    private final StripeAssinaturaService stripeAssinaturaService;

    @Transactional(readOnly = true)
    public AssinaturaDTO status(Long empresaId) {
        TenantAccess.require(empresaId);
        AssinaturaEmpresa a = assinaturaRepository.findFirstByEmpresaIdOrderByDataFimDesc(empresaId).orElse(null);
        if (a == null) return AssinaturaDTO.builder().status("SEM_ASSINATURA").plano("Sem plano").build();
        PlanoAssinatura p = a.getPlano();
        String state = mapearStatus(a);
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        var trialEnd = a.getTrialEndsAt() == null ? (a.getDataFim() == null ? null : a.getDataFim().atStartOfDay()) : a.getTrialEndsAt();
        boolean trial = a.getStatus() == StatusAssinatura.TESTE && !TrialPolicy.isExpired(a);
        long dias = trial && trialEnd != null ? Math.max(0, ChronoUnit.DAYS.between(TrialPolicy.now().toLocalDate(), trialEnd.toLocalDate())) : 0;
        return AssinaturaDTO.builder()
                .assinaturaId(a.getId())
                .planoId(p == null ? null : p.getId())
                .codigoPlano(p == null ? null : p.getCodigo())
                .plano(p == null ? "Plano indisponível" : p.getNome())
                .status(state)
                .precoFormatado(formatarPreco(a))
                .valorMensal(p == null ? a.getValorMensal() : p.getPrecoMensal())
                .valorAnual(p == null ? a.getValorAnual() : p.getPrecoAnual())
                .moeda(p == null ? "BRL" : p.getMoeda())
                .periodicidade(a.getPeriodicidade())
                .proximaCobranca(a.getDataFim() == null ? null : a.getDataFim().format(fmt))
                .trial(trial)
                .inicioTrial(a.getDataInicio() == null ? null : a.getDataInicio().format(fmt))
                .fimTrial(trialEnd == null ? null : trialEnd.format(fmt))
                .diasRestantesTrial(dias)
                .dataCancelamento(a.getDataCancelamento() == null ? null : a.getDataCancelamento().format(fmt))
                .cancelamentoAgendado(Boolean.TRUE.equals(a.getCancelamentoAoFimPeriodo()))
                .portalDisponivel(a.getEmpresa() != null && a.getEmpresa().getStripeCustomerId() != null
                        && !a.getEmpresa().getStripeCustomerId().isBlank())
                .build();
    }

    @Transactional(readOnly = true)
    public List<PlanoAssinaturaResponse> planos() {
        return planoAssinaturaService.findPublicPlans();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> pagamentos(Long empresaId) {
        TenantAccess.require(empresaId);
        return jdbc.queryForList("""
                SELECT stripe_invoice_id AS referencia, status, valor, moeda, url_fatura,
                       pago_em, atualizado_em
                FROM pagamentos_assinaturas WHERE empresa_id = ? ORDER BY atualizado_em DESC LIMIT 100
                """, empresaId);
    }

    public StripeCheckoutService.CheckoutResult checkout(Long empresaId, StripeCheckoutService.CheckoutRequest req) {
        return checkoutService.criar(empresaId, req);
    }

    public String portal(Long empresaId) throws com.stripe.exception.StripeException { return portalService.abrir(empresaId); }
    public void cancelar(Long empresaId) throws com.stripe.exception.StripeException { stripeAssinaturaService.cancelarAoFimDoPeriodo(empresaId); }
    public void reativar(Long empresaId) throws com.stripe.exception.StripeException { stripeAssinaturaService.reativar(empresaId); }

    private String mapearStatus(AssinaturaEmpresa a) {
        if (a.getStatus() == StatusAssinatura.TESTE_EXPIRADO
                || ("paused".equals(a.getStripeStatus()) && a.getTrialEndsAt() != null)) return "TESTE_EXPIRADO";
        if (a.getStatus() == StatusAssinatura.TESTE) return TrialPolicy.isExpired(a) ? "TESTE_EXPIRADO" : "TESTE_ATIVO";
        if (a.getStatus() == StatusAssinatura.INCOMPLETO || a.getStatus() == StatusAssinatura.INCOMPLETO_EXPIRADO
                || a.getStatus() == StatusAssinatura.NAO_PAGO) return "PAGAMENTO_PENDENTE";
        if (a.getStatus() == StatusAssinatura.ATRASADO) return "INADIMPLENTE";
        if (a.getStatus() == StatusAssinatura.SUSPENSO) return "SUSPENSA";
        if (a.getStatus() == StatusAssinatura.CANCELADO || a.getStatus() == StatusAssinatura.INATIVO) return "CANCELADA";
        if (Boolean.TRUE.equals(a.getCancelamentoAoFimPeriodo())) return "CANCELAMENTO_AGENDADO";
        return a.getStatus() == StatusAssinatura.ATIVO ? "ATIVA" : "BLOQUEADA";
    }

    private String formatarPreco(AssinaturaEmpresa a) {
        var valor = "ANUAL".equals(a.getPeriodicidade()) ? a.getValorAnual() : a.getValorMensal();
        if (valor == null) return "—";
        return String.format(java.util.Locale.forLanguageTag("pt-BR"), "R$ %,.2f", valor);
    }
}
