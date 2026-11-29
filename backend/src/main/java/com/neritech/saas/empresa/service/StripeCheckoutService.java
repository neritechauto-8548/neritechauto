package com.neritech.saas.empresa.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.domain.AssinaturaEmpresa;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.stripe.exception.StripeException;
import com.stripe.model.Price;
import com.stripe.model.Subscription;
import com.stripe.model.checkout.Session;
import com.stripe.param.checkout.SessionCreateParams;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class StripeCheckoutService {
    private final EmpresaRepository empresaRepository;
    private final PlanoAssinaturaRepository planoRepository;
    private final AssinaturaEmpresaRepository assinaturaRepository;
    private final UsuarioRepository usuarioRepository;
    private final StripeClienteService clienteService;
    private final StripeService stripe;
    private final StripeCatalogoService catalogo;

    @Value("${stripe.checkout.success-url}") private String successUrl;
    @Value("${stripe.checkout.cancel-url}") private String cancelUrl;

    public record CheckoutRequest(Long planoId, String periodicidade) {}
    public record CheckoutResult(String url, String status) {}

    @Transactional
    public CheckoutResult criar(Long empresaId, CheckoutRequest request) {
        TenantAccess.require(empresaId);
        if (!stripe.isConfigured()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Checkout indisponível: configure a chave Stripe de teste.");
        if (request == null || request.planoId() == null || request.periodicidade() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plano e periodicidade são obrigatórios.");
        }
        String periodicidade = request.periodicidade().trim().toUpperCase(Locale.ROOT);
        if (!"MENSAL".equals(periodicidade)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A contratação está disponível com cobrança mensal.");
        }

        Empresa empresa = empresaRepository.bloquearCadastro(empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Oficina não encontrada."));
        Authentication autenticacao = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacao == null || autenticacao.getName() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão autenticada necessária.");
        }
        Usuario usuario = usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(autenticacao.getName(), empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "O usuário autenticado não pertence a esta oficina."));
        PlanoAssinatura plano = planoRepository.findByIdAndAtivoTrue(request.planoId())
                .filter(p -> Integer.valueOf(1).equals(p.getNivel()) || Integer.valueOf(2).equals(p.getNivel()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Plano indisponível."));
        String priceId = resolverPreco(plano, periodicidade);
        validarPrecoStripe(priceId, plano, periodicidade);

        var atual = assinaturaRepository.findFirstByEmpresaIdAndStatusInOrderByDataInicioDesc(
                empresaId, List.of(StatusAssinatura.ATIVO, StatusAssinatura.ATRASADO,
                        StatusAssinatura.SUSPENSO, StatusAssinatura.INCOMPLETO, StatusAssinatura.TESTE,
                        StatusAssinatura.TESTE_EXPIRADO));
        if (atual.isPresent()
                && !atual.get().getId().equals(assinaturaPendente(empresaId).map(AssinaturaEmpresa::getId).orElse(null))
                && !podeSubstituirTeste(atual.get(), empresa)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A oficina já possui uma contratação pendente ou assinatura paga. Gerencie-a pelo portal.");
        }

        AssinaturaEmpresa assinatura = assinaturaPendente(empresaId).orElse(null);
        if (assinatura != null) {
            if (!plano.getId().equals(assinatura.getPlano().getId())
                    || !periodicidade.equals(assinatura.getPeriodicidade())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Já existe um checkout pendente. Conclua ou aguarde sua expiração antes de escolher outro plano.");
            }
            if (assinatura.getStripePriceId() != null && !assinatura.getStripePriceId().equals(priceId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "O preço do checkout pendente mudou. Aguarde a reconciliação antes de tentar novamente.");
            }
            if (assinatura.getStripeCheckoutSessionId() != null) {
                try {
                    Session existing = Session.retrieve(assinatura.getStripeCheckoutSessionId(), stripe.requestOptions(null));
                    if (existing.getUrl() != null && "open".equals(existing.getStatus())) {
                        return new CheckoutResult(existing.getUrl(), "PENDENTE");
                    }
                } catch (StripeException ignored) {
                    // A sessão expirada será substituída usando a mesma chave de idempotência.
                }
            }
        } else {
            assinatura = new AssinaturaEmpresa();
            assinatura.setEmpresa(empresa);
            assinatura.setPlano(plano);
            assinatura.setUsuarioCheckoutId(usuario.getId());
            assinatura.setDataInicio(LocalDate.now());
            assinatura.setDataFim(LocalDate.now());
            assinatura.setValorMensal(plano.getPrecoMensal() == null ? BigDecimal.ZERO : plano.getPrecoMensal());
            assinatura.setValorAnual(plano.getPrecoAnual());
            assinatura.setStatus(StatusAssinatura.INCOMPLETO);
            assinatura.setRenovacaoAutomatica(true);
            assinatura.setStripeCustomerId(empresa.getStripeCustomerId());
            assinatura.setChaveIdempotenciaCheckout(UUID.randomUUID().toString());
            assinatura.setPeriodicidade(periodicidade);
            assinaturaRepository.saveAndFlush(assinatura);
        }
        assinatura.setStripePriceId(priceId);
        assinatura.setUsuarioCheckoutId(usuario.getId());
        assinatura.setStatus(StatusAssinatura.INCOMPLETO);
        assinatura.setStripeStatus("checkout_pending");
        assinaturaRepository.saveAndFlush(assinatura);

        try {
            var customer = clienteService.obterOuCriar(empresaId);
            assinatura.setStripeCustomerId(customer.getId());
            SessionCreateParams.SubscriptionData subscriptionData = SessionCreateParams.SubscriptionData.builder()
                    .putMetadata("empresa_ref", empresa.getChaveStripeRef().toString())
                    .putMetadata("usuario_ref", usuario.getChaveStripeRef().toString())
                    .putMetadata("assinatura_ref", assinatura.getChaveIdempotenciaCheckout())
                    .build();
            SessionCreateParams params = SessionCreateParams.builder()
                    .setMode(SessionCreateParams.Mode.SUBSCRIPTION)
                    .setCustomer(customer.getId())
                    .setClientReferenceId(empresa.getChaveStripeRef().toString())
                    .setSuccessUrl(validarUrlRetorno(successUrl))
                    .setCancelUrl(validarUrlRetorno(cancelUrl))
                    .putMetadata("empresa_ref", empresa.getChaveStripeRef().toString())
                    .putMetadata("usuario_ref", usuario.getChaveStripeRef().toString())
                    .setSubscriptionData(subscriptionData)
                    .addLineItem(SessionCreateParams.LineItem.builder().setPrice(priceId).setQuantity(1L).build())
                    .build();
            Session session = Session.create(params,
                    stripe.requestOptions("neritech-checkout-" + assinatura.getChaveIdempotenciaCheckout()));
            assinatura.setStripeCheckoutSessionId(session.getId());
            assinaturaRepository.save(assinatura);
            return new CheckoutResult(session.getUrl(), "PENDENTE");
        } catch (StripeException falha) {
            assinatura.setStripeStatus("checkout_error");
            assinaturaRepository.save(assinatura);
            // Mantém a chave idempotente para que retry não crie uma segunda sessão.
            return new CheckoutResult(null, "FALHA");
        }
    }

    private java.util.Optional<AssinaturaEmpresa> assinaturaPendente(Long empresaId) {
        return assinaturaRepository.findFirstByEmpresaIdAndStatusAndStripeSubscriptionIdIsNullOrderByDataInicioDesc(
                empresaId, StatusAssinatura.INCOMPLETO);
    }

    private String resolverPreco(PlanoAssinatura plano, String periodicidade) {
        String valor = catalogo.preco(plano, "ANUAL".equals(periodicidade));
        if (!valor.startsWith("price_")) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "O preço deste plano ainda não foi configurado pela administração da plataforma.");
        }
        return valor;
    }

    private boolean podeSubstituirTeste(AssinaturaEmpresa assinatura, Empresa empresa) {
        if (assinatura.getStripeSubscriptionId() == null) {
            return assinatura.getStatus() == StatusAssinatura.TESTE || assinatura.getStatus() == StatusAssinatura.TESTE_EXPIRADO;
        }
        if (assinatura.getTrialEndsAt() == null) return false;
        try {
            var atual = Subscription.retrieve(assinatura.getStripeSubscriptionId(), stripe.requestOptions(null));
            return empresa.getStripeCustomerId() != null && empresa.getStripeCustomerId().equals(atual.getCustomer())
                    && ("paused".equals(atual.getStatus()) || "canceled".equals(atual.getStatus()));
        } catch (StripeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Não foi possível confirmar o fim do teste no Stripe.");
        }
    }

    void validarPrecoStripe(String priceId, PlanoAssinatura plano, String periodicidade) {
        try {
            Price price = Price.retrieve(priceId, stripe.requestOptions(null));
            String intervaloEsperado = "MENSAL".equals(periodicidade) ? "month" : "year";
            String produtoEsperado = catalogo.produto(plano);
            if (!Boolean.TRUE.equals(price.getActive()) || price.getRecurring() == null
                    || !intervaloEsperado.equals(price.getRecurring().getInterval())
                    || !Long.valueOf(1).equals(price.getRecurring().getIntervalCount())
                    || (!produtoEsperado.isEmpty() && !produtoEsperado.equals(price.getProduct()))
                    || !plano.getMoeda().equalsIgnoreCase(price.getCurrency())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "O preço Stripe não corresponde ao plano configurado.");
            }
            BigDecimal valorConfigurado = "MENSAL".equals(periodicidade) ? plano.getPrecoMensal() : plano.getPrecoAnual();
            if (price.getUnitAmount() == null || valorConfigurado == null
                    || BigDecimal.valueOf(price.getUnitAmount(), 2).compareTo(valorConfigurado) != 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "O valor do plano não corresponde ao preço configurado no Stripe.");
            }
        } catch (StripeException falha) {
            Throwable causa = falha.getCause();
            log.warn("Falha ao consultar preço no Stripe: plano={}, HTTP={}, código={}, requisição={}, exceção={}, causa={}",
                    plano.getId(), falha.getStatusCode(), falha.getCode(), falha.getRequestId(),
                    falha.getClass().getSimpleName(), causa == null ? null : causa.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Não foi possível validar o preço no Stripe.");
        }
    }

    private String validarUrlRetorno(String value) {
        try {
            java.net.URI uri = java.net.URI.create(value);
            boolean local = "http".equalsIgnoreCase(uri.getScheme())
                    && ("localhost".equalsIgnoreCase(uri.getHost()) || "127.0.0.1".equals(uri.getHost()));
            if (!("https".equalsIgnoreCase(uri.getScheme()) || local) || uri.getHost() == null
                    || uri.getRawUserInfo() != null) throw new IllegalArgumentException();
            return uri.toASCIIString();
        } catch (RuntimeException invalid) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "As URLs de retorno de cobrança não estão configuradas com segurança.");
        }
    }
}
