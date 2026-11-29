package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.trial.service.TrialPolicy;
import com.stripe.exception.StripeException;
import com.stripe.model.Subscription;
import com.stripe.param.SubscriptionCreateParams;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class StripeTrialService {
    private final StripeService stripe;
    private final StripeClienteService clientes;
    private final StripeCheckoutService checkout;
    private final StripeAssinaturaService sincronizacao;
    private final PlanoAssinaturaRepository planos;
    private final AssinaturaEmpresaRepository assinaturas;
    private final StripeCatalogoService catalogo;

    @Value("${stripe.trial.price.id:}") private String precoTrial;
    @Value("${stripe.segundo-plano.price-id:}") private String precoSegundoPlano;
    @Value("${stripe.webhook.secret:}") private String webhookSecret;
    @Value("${stripe.trial.days:" + TrialPolicy.DURATION_DAYS + "}") private int dias;

    public Optional<PlanoAssinatura> planoConfigurado() {
        boolean periodoValido = dias >= 1 && dias <= 730;
        boolean chaveStripeValida = stripe.isConfigured();
        boolean webhookValido = webhookSecret != null && webhookSecret.matches("whsec_[A-Za-z0-9]{24,}");
        boolean precoPlusValido = precoTrial != null && precoTrial.startsWith("price_");
        if (!periodoValido || !chaveStripeValida || !webhookValido || !precoPlusValido) {
            return Optional.empty();
        }
        var disponiveis = planos.findByAtivoTrue();
        boolean segundoConfigurado = precoSegundoPlano != null && !precoSegundoPlano.isBlank();
        boolean segundoValido = !segundoConfigurado || (!precoTrial.equals(precoSegundoPlano)
                && disponiveis.stream()
                        .filter(plano -> Integer.valueOf(1).equals(plano.getNivel()))
                        .anyMatch(plano -> precoSegundoPlano.equals(catalogo.preco(plano, false))));
        if (!segundoValido) return Optional.empty();
        var plus = disponiveis.stream()
                .filter(plano -> Integer.valueOf(2).equals(plano.getNivel()))
                .filter(plano -> precoTrial.equals(catalogo.preco(plano, false)))
                .findFirst();
        return plus;
    }

    public int duracaoDias() {
        return dias;
    }

    public record Periodo(String plano, LocalDateTime inicio, LocalDateTime fim) {}

    public Periodo iniciar(Empresa empresa, Long planoId) {
        PlanoAssinatura plano = planoConfigurado().filter(p -> p.getId().equals(planoId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                        "O plano do teste grátis não está disponível."));
        checkout.validarPrecoStripe(precoTrial, plano, "MENSAL");
        var local = assinaturas.findFirstByEmpresaIdOrderByDataFimDesc(empresa.getId()).orElseThrow();
        var referencia = empresa.getChaveStripeRef().toString();
        try {
            var cliente = clientes.obterOuCriar(empresa.getId());
            var parametros = SubscriptionCreateParams.builder()
                    .setCustomer(cliente.getId())
                    .addItem(SubscriptionCreateParams.Item.builder().setPrice(precoTrial).build())
                    .setTrialPeriodDays((long) dias)
                    .putMetadata("empresa_ref", referencia)
                    .setTrialSettings(SubscriptionCreateParams.TrialSettings.builder()
                            .setEndBehavior(SubscriptionCreateParams.TrialSettings.EndBehavior.builder()
                                    .setMissingPaymentMethod(SubscriptionCreateParams.TrialSettings.EndBehavior
                                            .MissingPaymentMethod.PAUSE).build()).build())
                    .build();
            var criada = Subscription.create(parametros, stripe.requestOptions("neritech-trial-" + referencia));
            if (!"trialing".equals(criada.getStatus()) || criada.getTrialStart() == null || criada.getTrialEnd() == null
                    || !cliente.getId().equals(criada.getCustomer())) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "O Stripe ainda não confirmou o teste grátis.");
            }
            local.setStripeSubscriptionId(criada.getId());
            local.setStripePriceId(precoTrial);
            assinaturas.saveAndFlush(local);
            sincronizacao.sincronizar(criada);
            LocalDateTime inicio = java.time.Instant.ofEpochSecond(criada.getTrialStart())
                    .atZone(TrialPolicy.ZONE).toLocalDateTime();
            LocalDateTime fim = java.time.Instant.ofEpochSecond(criada.getTrialEnd())
                    .atZone(TrialPolicy.ZONE).toLocalDateTime();
            return new Periodo(plano.getNome(), inicio, fim);
        } catch (StripeException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Não foi possível iniciar o teste no Stripe. Tente novamente.");
        }
    }
}
