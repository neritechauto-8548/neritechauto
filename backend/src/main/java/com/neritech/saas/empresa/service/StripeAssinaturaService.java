package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.AssinaturaEmpresa;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.trial.service.TrialPolicy;
import com.stripe.exception.StripeException;
import com.stripe.model.Subscription;
import com.stripe.model.checkout.Session;
import com.stripe.param.SubscriptionUpdateParams;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Service
@RequiredArgsConstructor
public class StripeAssinaturaService {
    private final EmpresaRepository empresaRepository;
    private final AssinaturaEmpresaRepository assinaturaRepository;
    private final PlanoAssinaturaRepository planoRepository;
    private final UsuarioRepository usuarioRepository;
    private final StripeService stripe;
    private final StripeOperacaoIdempotenciaService idempotencia;
    private final JdbcTemplate jdbc;
    private final StripeCatalogoService catalogo;
    @org.springframework.beans.factory.annotation.Value("${assinatura.inadimplencia.tolerancia-dias:3}")
    private int diasTolerancia;

    @Transactional
    public void sincronizarAtual(String stripeSubscriptionId) throws StripeException {
        var empresaId = assinaturaRepository.findEmpresaIdByStripeSubscriptionId(stripeSubscriptionId);
        if (empresaId.isEmpty()) {
            Subscription primeiraConsulta = Subscription.retrieve(stripeSubscriptionId, stripe.requestOptions(null));
            empresaId = empresaRepository.findByStripeCustomerId(primeiraConsulta.getCustomer()).map(Empresa::getId);
        }
        if (empresaId.isEmpty()) return;
        // Serialize the Stripe read and local write with checkout, cancellation and reactivation.
        var empresa = empresaRepository.bloquearCadastro(empresaId.get());
        if (empresa.isEmpty()) return;
        sincronizar(empresa.get(), Subscription.retrieve(stripeSubscriptionId, stripe.requestOptions(null)));
    }

    @Transactional
    public void cancelarAoFimDoPeriodo(Long empresaId) throws StripeException {
        TenantAccess.require(empresaId);
        cancelarAoFimDoPeriodoInterno(empresaId);
    }

    /** Entrada privilegiada para administração global; autorização deve ocorrer no controller Backoffice. */
    @Transactional
    public void cancelarAdministrativamente(Long empresaId) throws StripeException {
        cancelarAoFimDoPeriodoInterno(empresaId);
    }

    private void cancelarAoFimDoPeriodoInterno(Long empresaId) throws StripeException {
        bloquearEmpresa(empresaId);
        AssinaturaEmpresa assinatura = assinaturaRepository.findFirstByEmpresaIdOrderByDataFimDesc(empresaId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Assinatura não encontrada."));
        if (assinatura.getStatus() == StatusAssinatura.TESTE && assinatura.getStripeSubscriptionId() == null) {
            assinatura.setStatus(StatusAssinatura.CANCELADO);
            assinatura.setDataCancelamento(LocalDate.now(ZoneOffset.UTC));
            assinaturaRepository.save(assinatura);
            registrarHistorico(empresaId, assinatura.getId(), StatusAssinatura.TESTE, StatusAssinatura.CANCELADO, "EMPRESA");
            notificar(empresaId, "ASSINATURA_CANCELADA", assinatura.getId().toString());
            return;
        }
        if (assinatura.getStripeSubscriptionId() == null) throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.CONFLICT, "Não há assinatura Stripe ativa para cancelar.");
        Subscription atual = Subscription.retrieve(assinatura.getStripeSubscriptionId(), stripe.requestOptions(null));
        SubscriptionUpdateParams params = SubscriptionUpdateParams.builder().setCancelAtPeriodEnd(true).build();
        String chave = idempotencia.reservar(assinatura.getId(), StripeOperacaoIdempotenciaService.Operacao.CANCELAR);
        atual.update(params, stripe.requestOptions("neritech-cancel-" + chave));
        sincronizarAtual(assinatura.getStripeSubscriptionId());
    }

    @Transactional
    public void reativar(Long empresaId) throws StripeException {
        TenantAccess.require(empresaId);
        reativarInterno(empresaId);
    }

    /** Entrada privilegiada para administração global; autorização deve ocorrer no controller Backoffice. */
    @Transactional
    public void reativarAdministrativamente(Long empresaId) throws StripeException {
        reativarInterno(empresaId);
    }

    private void reativarInterno(Long empresaId) throws StripeException {
        bloquearEmpresa(empresaId);
        AssinaturaEmpresa assinatura = assinaturaRepository.findFirstByEmpresaIdOrderByDataFimDesc(empresaId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Assinatura não encontrada."));
        if (assinatura.getStripeSubscriptionId() == null || !Boolean.TRUE.equals(assinatura.getCancelamentoAoFimPeriodo())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Não há cancelamento agendado para reverter.");
        }
        Subscription atual = Subscription.retrieve(assinatura.getStripeSubscriptionId(), stripe.requestOptions(null));
        SubscriptionUpdateParams params = SubscriptionUpdateParams.builder().setCancelAtPeriodEnd(false).build();
        String chave = idempotencia.reservar(assinatura.getId(), StripeOperacaoIdempotenciaService.Operacao.REATIVAR);
        atual.update(params, stripe.requestOptions("neritech-reactivate-" + chave));
        sincronizarAtual(assinatura.getStripeSubscriptionId());
        notificar(empresaId, "ASSINATURA_REATIVADA", chave);
    }

    @Transactional
    public void sincronizar(Subscription stripeSubscription) {
        empresaRepository.findByStripeCustomerId(stripeSubscription.getCustomer())
                .flatMap(empresa -> empresaRepository.bloquearCadastro(empresa.getId()))
                .ifPresent(empresa -> sincronizar(empresa, stripeSubscription));
    }

    private void sincronizar(Empresa empresa, Subscription stripeSubscription) {
        if (!java.util.Objects.equals(empresa.getStripeCustomerId(), stripeSubscription.getCustomer())) return;
        var vinculada = assinaturaRepository.findByStripeSubscriptionId(stripeSubscription.getId());
        AssinaturaEmpresa assinatura = vinculada
                .orElseGet(() -> assinaturaRepository
                        .findFirstByEmpresaIdAndStripeCheckoutSessionIdIsNotNullAndStripeSubscriptionIdIsNullOrderByDataInicioDesc(empresa.getId())
                        .orElseGet(() -> novaAssinatura(empresa)));
        if (assinatura.getEmpresa() == null || !empresa.getId().equals(assinatura.getEmpresa().getId())) return;

        if (stripeSubscription.getItems() == null || stripeSubscription.getItems().getData() == null
                || stripeSubscription.getItems().getData().size() != 1) return;
        var preco = stripeSubscription.getItems().getData().getFirst().getPrice();
        if (preco == null || preco.getId() == null) return;
        String priceId = preco.getId();
        String precoAnterior = assinatura.getStripePriceId();
        boolean mudouPreco = precoAnterior != null && !precoAnterior.equals(priceId);
        if (mudouPreco && (vinculada.isEmpty() || "checkout_completed".equals(assinatura.getStripeStatus())
                || "trialing".equals(stripeSubscription.getStatus()))) return;
        PlanoAssinatura plano = planoRepository.findAll().stream()
                .filter(p -> priceId.equals(catalogo.preco(p, false)) || priceId.equals(catalogo.preco(p, true)))
                .filter(p -> catalogo.produto(p).isEmpty() || catalogo.produto(p).equals(preco.getProduct()))
                .findFirst().orElse(!mudouPreco && precoAnterior != null ? assinatura.getPlano() : null);
        if (plano == null) return;

        StatusAssinatura anterior = assinatura.getStatus();
        Long planoAnterior = assinatura.getPlano() == null ? null : assinatura.getPlano().getId();
        assinatura.setPlano(plano);
        assinatura.setStripeCustomerId(empresa.getStripeCustomerId());
        assinatura.setStripeSubscriptionId(stripeSubscription.getId());
        assinatura.setStripePriceId(priceId);
        assinatura.setStripeProductId(preco.getProduct());
        assinatura.setStripeStatus(stripeSubscription.getStatus());
        assinatura.setCancelamentoAoFimPeriodo(Boolean.TRUE.equals(stripeSubscription.getCancelAtPeriodEnd()));
        assinatura.setRenovacaoAutomatica(!Boolean.TRUE.equals(stripeSubscription.getCancelAtPeriodEnd()));
        assinatura.setStatus(mapearStatus(stripeSubscription.getStatus()));
        if ("past_due".equals(stripeSubscription.getStatus())) {
            if (assinatura.getGracePeriodEndsAt() == null) assinatura.setGracePeriodEndsAt(TrialPolicy.now().plusDays(Math.max(0, diasTolerancia)));
        } else if ("active".equals(stripeSubscription.getStatus())) {
            assinatura.setGracePeriodEndsAt(null);
        }
        Long inicio = stripeSubscription.getCurrentPeriodStart();
        Long fim = stripeSubscription.getCurrentPeriodEnd();
        if (inicio != null) assinatura.setDataInicio(Instant.ofEpochSecond(inicio).atZone(ZoneOffset.UTC).toLocalDate());
        if (fim != null) {
            LocalDateTime dataFim = Instant.ofEpochSecond(fim).atZone(ZoneOffset.UTC).toLocalDateTime();
            assinatura.setDataFim(dataFim.toLocalDate());
            assinatura.setSubscriptionEndsAt(dataFim);
        }
        if (stripeSubscription.getTrialEnd() != null) {
            assinatura.setTrialEndsAt(Instant.ofEpochSecond(stripeSubscription.getTrialEnd())
                    .atZone(TrialPolicy.ZONE).toLocalDateTime());
        }
        if (priceId.equals(catalogo.preco(plano, true))) {
            assinatura.setPeriodicidade("ANUAL");
            assinatura.setValorAnual(plano.getPrecoAnual());
        } else {
            assinatura.setPeriodicidade("MENSAL");
            assinatura.setValorMensal(plano.getPrecoMensal());
        }
        assinaturaRepository.saveAndFlush(assinatura);

        // O trial local é substituído pelo primeiro estado Stripe confirmado.
        assinaturaRepository.findByEmpresaId(empresa.getId()).stream()
                .filter(a -> a.getStatus() == StatusAssinatura.TESTE && !a.getId().equals(assinatura.getId()))
                .forEach(a -> { a.setStatus(StatusAssinatura.CANCELADO); assinaturaRepository.save(a); });
        if (anterior != assinatura.getStatus()) {
            registrarHistorico(empresa.getId(), assinatura.getId(), anterior, assinatura.getStatus(), "STRIPE");
            notificar(empresa.getId(), "STATUS_ASSINATURA", stripeSubscription.getId());
            if (assinatura.getStatus() == StatusAssinatura.CANCELADO) {
                notificar(empresa.getId(), "ASSINATURA_CANCELADA", assinatura.getId().toString());
            }
            if ("paused".equals(stripeSubscription.getStatus()) && assinatura.getTrialEndsAt() != null) {
                notificar(empresa.getId(), "TESTE_ENCERRADO", assinatura.getId().toString());
            }
        }
        if (planoAnterior != null && !planoAnterior.equals(plano.getId())) {
            String fatura = stripeSubscription.getLatestInvoice();
            notificar(empresa.getId(), "PLANO_ALTERADO",
                    stripeSubscription.getId() + ":" + priceId + ":" + (fatura == null ? "" : fatura));
        }
    }

    @Transactional
    public void registrarCheckoutConcluido(Session session) {
        assinaturaRepository.findEmpresaIdByStripeCheckoutSessionId(session.getId()).ifPresent(this::bloquearEmpresa);
        assinaturaRepository.findByStripeCheckoutSessionId(session.getId()).ifPresent(assinatura -> {
            Empresa empresa = assinatura.getEmpresa();
            String referencia = session.getMetadata() == null ? null : session.getMetadata().get("empresa_ref");
            if (empresa == null || !java.util.Objects.equals(empresa.getStripeCustomerId(), session.getCustomer())
                    || !empresa.getChaveStripeRef().toString().equals(referencia)
                    || !"subscription".equals(session.getMode())) {
                throw new IllegalStateException("Checkout não corresponde à oficina vinculada.");
            }
            if (assinatura.getUsuarioCheckoutId() != null) {
                String usuarioReferencia = session.getMetadata() == null ? null : session.getMetadata().get("usuario_ref");
                Usuario usuario = usuarioRepository.findByIdAndEmpresaId(assinatura.getUsuarioCheckoutId(), empresa.getId())
                        .orElseThrow(() -> new IllegalStateException("Checkout não corresponde ao usuário da oficina."));
                if (!usuario.getChaveStripeRef().toString().equals(usuarioReferencia)) {
                    throw new IllegalStateException("Checkout não corresponde ao usuário da oficina.");
                }
            }
            String subscriptionId = session.getSubscription();
            if (subscriptionId != null && assinatura.getStripeSubscriptionId() != null
                    && !subscriptionId.equals(assinatura.getStripeSubscriptionId())) {
                throw new IllegalStateException("Checkout vinculado a outra assinatura.");
            }
            if (subscriptionId != null) assinatura.setStripeSubscriptionId(subscriptionId);
            assinatura.setStripeStatus("checkout_completed");
            assinaturaRepository.save(assinatura);
        });
    }

    @Transactional
    public void registrarCheckoutFalho(String sessionId) {
        assinaturaRepository.findEmpresaIdByStripeCheckoutSessionId(sessionId).ifPresent(this::bloquearEmpresa);
        assinaturaRepository.findByStripeCheckoutSessionId(sessionId).ifPresent(assinatura -> {
            assinatura.setStatus(StatusAssinatura.NAO_PAGO);
            assinatura.setStripeStatus("checkout_payment_failed");
            assinaturaRepository.save(assinatura);
            notificar(assinatura.getEmpresa().getId(), "PAGAMENTO_RECUSADO", sessionId);
        });
    }

    @Transactional
    public void notificarFimTeste(String stripeSubscriptionId) {
        assinaturaRepository.findByStripeSubscriptionId(stripeSubscriptionId).ifPresent(assinatura ->
                notificar(assinatura.getEmpresa().getId(), "TESTE_PROXIMO_VENCIMENTO", assinatura.getId().toString()));
    }

    @Transactional
    public void registrarFatura(com.stripe.model.Invoice invoice, boolean pagamentoFalhou) {
        String customerId = invoice.getCustomer();
        Empresa empresa = empresaRepository.findByStripeCustomerId(customerId).orElse(null);
        if (empresa == null || invoice.getId() == null) return;
        bloquearEmpresa(empresa.getId());
        String subscriptionId = invoice.getSubscription();
        AssinaturaEmpresa assinatura = subscriptionId == null ? null
                : assinaturaRepository.findByStripeSubscriptionId(subscriptionId).orElse(null);
        Long valorEmCentavos = valorEmCentavosDaFatura(invoice, pagamentoFalhou);
        BigDecimal valor = valorEmCentavos == null ? BigDecimal.ZERO : BigDecimal.valueOf(valorEmCentavos, 2);
        String estado = pagamentoFalhou ? "RECUSADO" : "paid".equalsIgnoreCase(invoice.getStatus()) ? "PAGO"
                : "void".equalsIgnoreCase(invoice.getStatus()) ? "CANCELADO" : "PENDENTE";
        jdbc.update("""
                INSERT INTO pagamentos_assinaturas
                    (empresa_id, assinatura_id, stripe_invoice_id, stripe_subscription_id, status, valor, moeda,
                     url_fatura, pago_em, atualizado_em)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT (stripe_invoice_id) DO UPDATE SET
                    assinatura_id = EXCLUDED.assinatura_id, status = EXCLUDED.status, valor = EXCLUDED.valor,
                    moeda = EXCLUDED.moeda, url_fatura = EXCLUDED.url_fatura, pago_em = EXCLUDED.pago_em,
                    atualizado_em = CURRENT_TIMESTAMP
                """, empresa.getId(), assinatura == null ? null : assinatura.getId(), invoice.getId(),
                subscriptionId, estado, valor, invoice.getCurrency() == null ? "BRL" : invoice.getCurrency().toUpperCase(),
                invoice.getHostedInvoiceUrl(), "PAGO".equals(estado) ? LocalDateTime.now(ZoneOffset.UTC) : null);
        if (assinatura != null) {
            assinatura.setUltimaFaturaId(invoice.getId());
            assinaturaRepository.save(assinatura);
        }
        if (pagamentoFalhou) {
            notificar(empresa.getId(), "PAGAMENTO_RECUSADO", invoice.getId());
        } else if ("PAGO".equals(estado) && valor.signum() > 0) {
            notificar(empresa.getId(), "PAGAMENTO_CONFIRMADO", invoice.getId());
        }
    }

    private AssinaturaEmpresa novaAssinatura(Empresa empresa) {
        AssinaturaEmpresa a = new AssinaturaEmpresa();
        a.setEmpresa(empresa);
        a.setDataInicio(LocalDate.now(ZoneOffset.UTC));
        a.setDataFim(LocalDate.now(ZoneOffset.UTC));
        a.setValorMensal(BigDecimal.ZERO);
        a.setStatus(StatusAssinatura.INCOMPLETO);
        return a;
    }

    private StatusAssinatura mapearStatus(String status) {
        return switch (status == null ? "" : status) {
            case "active" -> StatusAssinatura.ATIVO;
            case "trialing" -> StatusAssinatura.TESTE;
            case "past_due" -> StatusAssinatura.ATRASADO;
            case "canceled" -> StatusAssinatura.CANCELADO;
            case "unpaid", "paused" -> StatusAssinatura.SUSPENSO;
            case "incomplete" -> StatusAssinatura.INCOMPLETO;
            case "incomplete_expired" -> StatusAssinatura.INCOMPLETO_EXPIRADO;
            default -> StatusAssinatura.INATIVO;
        };
    }

    private void registrarHistorico(Long empresaId, Long assinaturaId, StatusAssinatura anterior,
            StatusAssinatura novo, String origem) {
        jdbc.update("INSERT INTO historico_assinaturas (empresa_id, assinatura_id, status_anterior, status_novo, origem) VALUES (?, ?, ?, ?, ?)",
                empresaId, assinaturaId, anterior == null ? null : anterior.name(), novo.name(), origem);
    }

    private void bloquearEmpresa(Long empresaId) {
        if (empresaRepository.bloquearCadastro(empresaId).isEmpty()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "Oficina não encontrada.");
        }
    }

    private void notificar(Long empresaId, String evento, String referencia) {
        jdbc.update("""
                INSERT INTO notificacoes_assinatura (empresa_id, evento, referencia, canal, estado)
                VALUES (?, ?, ?, 'SISTEMA', 'PENDENTE') ON CONFLICT DO NOTHING
                """, empresaId, evento, referencia);
    }

    static Long valorEmCentavosDaFatura(com.stripe.model.Invoice invoice, boolean pagamentoFalhou) {
        boolean paga = !pagamentoFalhou && "paid".equalsIgnoreCase(invoice.getStatus());
        Long valor = paga ? invoice.getAmountPaid() : invoice.getAmountDue();
        if (valor == null) valor = paga ? invoice.getAmountDue() : invoice.getAmountPaid();
        return valor == null ? 0L : valor;
    }
}
