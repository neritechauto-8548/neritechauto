package com.neritech.saas.trial.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.common.mail.EmailService;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.service.StripeService;
import com.neritech.saas.empresa.service.StripePortalService;
import com.neritech.saas.empresa.service.StripeAssinaturaService;
import com.neritech.saas.empresa.service.StripeCheckoutService;
import com.neritech.saas.gestaoUsuarios.dto.LoginRequest;
import com.neritech.saas.gestaoUsuarios.dto.ResetPasswordRequest;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.service.AuthService;
import com.neritech.saas.trial.dto.TrialRegisterRequest;
import com.stripe.model.Subscription;
import com.stripe.model.PaymentMethod;
import com.stripe.model.Invoice;
import com.stripe.model.checkout.Session;
import com.stripe.param.PaymentMethodAttachParams;
import com.stripe.param.SubscriptionCreateParams;
import com.stripe.param.SubscriptionUpdateParams;
import com.stripe.param.checkout.SessionExpireParams;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.nio.file.Path;
import org.springframework.test.context.TestPropertySource;

import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@EnabledIfEnvironmentVariable(named = "STRIPE_HOMOLOGACAO_REAL", matches = "true")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@TestPropertySource(properties = {
        "stripe.api.require-test-key=true",
        "trial.legal.version=qa-v1",
        "trial.legal.terms-url=https://neritech.test/termos",
        "trial.legal.privacy-url=https://neritech.test/privacidade",
        "stripe.checkout.success-url=${STRIPE_HOMOLOGACAO_WEB:http://localhost:4200}/configuracoes/assinatura?checkout=success",
        "stripe.checkout.cancel-url=${STRIPE_HOMOLOGACAO_WEB:http://localhost:4200}/configuracoes/assinatura?checkout=cancel",
        "stripe.portal.return-url=${STRIPE_HOMOLOGACAO_WEB:http://localhost:4200}/configuracoes/assinatura",
        "neritech.identidade.hmac-chave=chave-local-exclusiva-de-testes-qa",
        "neritech.identidade.chave-aes=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
})
class TrialStripeSandboxIntegrationTest extends AbstractIntegrationTest {
    private static final Pattern WEBHOOK_ACK = Pattern.compile("\\[200\\].*\\[(evt_[A-Za-z0-9_]+)\\]");
    @Autowired TrialService trial;
    @Autowired StripeService stripe;
    @Autowired StripePortalService portal;
    @Autowired StripeAssinaturaService sincronizacao;
    @Autowired StripeCheckoutService checkout;
    @Autowired AuthService auth;
    @Autowired UsuarioRepository usuarios;
    @Autowired AssinaturaEmpresaRepository assinaturas;
    @Autowired PlanoAssinaturaRepository planos;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @MockBean EmailService email;
    @LocalServerPort int porta;
    @Value("${server.servlet.context-path:}") String contexto;
    private Process listener;
    private final Set<String> eventosConfirmados = ConcurrentHashMap.newKeySet();

    @BeforeAll
    void conectarWebhookDoSandboxSeDisponivel() throws Exception {
        String executavel = System.getenv("STRIPE_HOMOLOGACAO_CLI");
        if (executavel == null || executavel.isBlank()) return;

        listener = new ProcessBuilder(executavel, "listen", "--events",
                "customer.subscription.updated,customer.subscription.created,checkout.session.completed,invoice.paid,invoice.payment_failed",
                "--forward-to", "http://127.0.0.1:" + porta + contexto + "/v1/assinatura/webhook")
                .redirectErrorStream(true).start();
        var pronto = new CompletableFuture<Void>();
        Thread.startVirtualThread(() -> {
            try (var linhas = listener.inputReader()) {
                linhas.lines().forEach(linha -> {
                    if (linha.contains("Ready!")) pronto.complete(null);
                    var ack = WEBHOOK_ACK.matcher(linha);
                    if (ack.find()) eventosConfirmados.add(ack.group(1));
                });
                pronto.completeExceptionally(new IllegalStateException("Stripe CLI encerrou antes de escutar webhooks."));
            } catch (java.io.IOException e) {
                pronto.completeExceptionally(new IllegalStateException("A saída da Stripe CLI ficou indisponível."));
            }
        });
        pronto.get(35, TimeUnit.SECONDS);
    }

    @AfterAll
    void encerrarListener() {
        if (listener != null) listener.destroy();
    }

    @AfterEach
    void limparEscopo() {
        TenantContext.clear();
        SecurityContextHolder.clearContext();
    }

    @ParameterizedTest
    @ValueSource(strings = {"529.982.247-25", "11.222.333/0001-81"})
    void iniciaUmaAssinaturaStripeSemCartaoParaCadaDocumento(String documento) throws Exception {
        assertThat(stripe.isTestMode()).isTrue();
        when(email.isPasswordResetConfigured()).thenReturn(true);

        var pedido = new TrialRegisterRequest();
        pedido.setNomeCompleto("Responsável QA Stripe");
        pedido.setNomeEmpresa("Oficina QA Stripe");
        pedido.setEmail("stripe-qa-" + UUID.randomUUID() + "@neritech.test");
        pedido.setTelefone("85987654321");
        pedido.setCnpjOuCpf(documento);
        pedido.setAceiteLegal(true);
        pedido.setVersaoLegal("qa-v1");

        var pendente = trial.registerTrial(pedido, "127.0.0.1");
        var codigo = ArgumentCaptor.forClass(String.class);
        verify(email).sendTrialVerificationCode(eq(pedido.getEmail()), codigo.capture());
        assertThat(trial.verificarCodigo(pendente.getPendingId(), "EMAIL", codigo.getValue()).isEmailVerificado()).isTrue();
        assertThat(trial.concluirCadastro(pendente.getPendingId()).isSuccess()).isTrue();
        assertThat(trial.concluirCadastro(pendente.getPendingId()).isSuccess()).isTrue();

        var usuario = usuarios.findByEmailIgnoreCase(pedido.getEmail()).orElseThrow();
        var assinatura = assinaturas.findFirstByEmpresaIdOrderByDataFimDesc(usuario.getEmpresaId()).orElseThrow();
        var remota = Subscription.retrieve(assinatura.getStripeSubscriptionId(), stripe.requestOptions(null));
        assertThat(remota.getLivemode()).isFalse();
        assertThat(remota.getStatus()).isEqualTo("trialing");
        assertThat(remota.getCustomer()).isEqualTo(assinatura.getStripeCustomerId());
        assertThat(remota.getTrialEnd()).isNotNull();
        assertThat(remota.getDefaultPaymentMethod()).isNull();
        assertThat(remota.getTrialSettings().getEndBehavior().getMissingPaymentMethod()).isEqualTo("pause");
        assertThat(remota.getItems().getData()).hasSize(1);
        assertThat(remota.getItems().getData().getFirst().getPrice().getId()).isEqualTo(assinatura.getStripePriceId());

        var ativacao = ArgumentCaptor.forClass(String.class);
        verify(email).sendTrialActivation(eq(pedido.getEmail()), eq(pedido.getNomeCompleto()),
                eq(pedido.getNomeEmpresa()), eq("NeriTech Ultra"), any(), any(), ativacao.capture());
        String senha = "Oficina-QA!6" + UUID.randomUUID();
        auth.resetPassword(new ResetPasswordRequest(ativacao.getValue(), senha));
        TenantContext.clear();
        var login = auth.login(new LoginRequest(pedido.getEmail(), senha, "127.0.0.1", "QA Assinaturas Stripe"));
        assertThat(login.getAccessToken()).isNotBlank();
        assertThat(login.getEmpresaId()).isEqualTo(usuario.getEmpresaId());
        TenantContext.setCurrentTenant(usuario.getEmpresaId());
        assertThat(portal.abrir(usuario.getEmpresaId())).startsWith("https://billing.stripe.com/");
        sincronizacao.cancelarAoFimDoPeriodo(usuario.getEmpresaId());
        assertThat(Subscription.retrieve(remota.getId(), stripe.requestOptions(null)).getCancelAtPeriodEnd()).isTrue();
        sincronizacao.reativar(usuario.getEmpresaId());
        assertThat(Subscription.retrieve(remota.getId(), stripe.requestOptions(null)).getCancelAtPeriodEnd()).isFalse();
        if (listener != null) verificarWebhookProcessado(remota.getId());
        verificarCheckoutAposPausa(usuario.getEmpresaId(), pedido.getEmail(), senha, remota, documento.contains("/") ? 2 : 1);
    }

    private void verificarCheckoutAposPausa(Long empresaId, String emailDoUsuario, String senha, Subscription assinatura, int nivel)
            throws Exception {
        var atual = assinatura.update(
                SubscriptionUpdateParams.builder().setTrialEnd(SubscriptionUpdateParams.TrialEnd.NOW).build(),
                stripe.requestOptions("qa-testar-pausa-" + assinatura.getId()));
        long limite = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        while (!"paused".equals(atual.getStatus()) && System.nanoTime() < limite) {
            Thread.sleep(500);
            atual = Subscription.retrieve(assinatura.getId(), stripe.requestOptions(null));
        }
        assertThat(atual.getStatus()).isEqualTo("paused");
        sincronizacao.sincronizarAtual(assinatura.getId());
        var plano = planos.findByAtivoTrue().stream()
                .filter(p -> Integer.valueOf(nivel).equals(p.getNivel())).findFirst().orElseThrow();
        if (System.getenv("STRIPE_HOMOLOGACAO_WEB") != null) {
            var destino = planos.findByAtivoTrue().stream().filter(p -> Integer.valueOf(2).equals(p.getNivel()))
                    .findFirst().orElseThrow();
            String trocarPara = nivel == 1 ? destino.getNome() : "";
            if ("true".equals(System.getenv("STRIPE_HOMOLOGACAO_PORTAL"))) {
                prepararAssinaturaPagaNoSandbox(empresaId, assinatura.getCustomer(), plano);
                testarInterfaceAutenticada(emailDoUsuario, senha, plano.getNome(), trocarPara, true);
                return;
            }
            testarInterfaceAutenticada(emailDoUsuario, senha, plano.getNome(), trocarPara, false);
            String checkoutId = assinaturas.findByEmpresaId(empresaId).stream()
                    .map(a -> a.getStripeCheckoutSessionId()).filter(java.util.Objects::nonNull)
                    .findFirst().orElseThrow();
            var pago = Session.retrieve(checkoutId, stripe.requestOptions(null));
            assertThat(pago.getLivemode()).isFalse();
            assertThat(pago.getCustomer()).isEqualTo(assinatura.getCustomer());
            assertThat(pago.getStatus()).isEqualTo("complete");
            assertThat(pago.getPaymentStatus()).isEqualTo("paid");
            assertThat(pago.getAmountTotal()).isEqualTo(plano.getPrecoMensal().movePointRight(2).longValueExact());
            assertThat(pago.getCurrency()).isEqualToIgnoringCase(plano.getMoeda());
            verificarWebhookProcessado(pago.getId(), "checkout.session.completed");
            verificarFaturaPaga(empresaId, pago.getInvoice(), plano);
            return;
        }
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(emailDoUsuario, null, List.of()));
        var pedidoCheckout = new StripeCheckoutService.CheckoutRequest(plano.getId(), "MENSAL");
        var contratacao = checkout.criar(empresaId, pedidoCheckout);
        assertThat(checkout.criar(empresaId, pedidoCheckout).url()).isEqualTo(contratacao.url());
        var pendente = assinaturas.findFirstByEmpresaIdAndStatusAndStripeSubscriptionIdIsNullOrderByDataInicioDesc(
                empresaId, StatusAssinatura.INCOMPLETO).orElseThrow();
        var sessao = Session.retrieve(pendente.getStripeCheckoutSessionId(), stripe.requestOptions(null));
        assertThat(sessao.getLivemode()).isFalse();
        assertThat(sessao.getCustomer()).isEqualTo(assinatura.getCustomer());
        assertThat(sessao.getAmountTotal()).isEqualTo(plano.getPrecoMensal().movePointRight(2).longValueExact());
        assertThat(sessao.getCurrency()).isEqualToIgnoringCase(plano.getMoeda());
        sessao.expire(SessionExpireParams.builder().build(), stripe.requestOptions(null));
    }

    private void prepararAssinaturaPagaNoSandbox(Long empresaId, String clienteStripe, PlanoAssinatura plano)
            throws Exception {
        assertThat(stripe.isTestMode()).isTrue();
        String preco = System.getenv(Integer.valueOf(2).equals(plano.getNivel())
                ? "STRIPE_PRICE_PLUS_ID" : "STRIPE_PRICE_SEGUNDO_PLANO_ID");
        assertThat(preco).startsWith("price_");
        var opcoes = stripe.requestOptions(null);
        var cartao = PaymentMethod.retrieve("pm_card_visa", opcoes)
                .attach(PaymentMethodAttachParams.builder().setCustomer(clienteStripe).build(), opcoes);
        var ativa = Subscription.create(SubscriptionCreateParams.builder()
                .setCustomer(clienteStripe).setDefaultPaymentMethod(cartao.getId())
                .setPaymentBehavior(SubscriptionCreateParams.PaymentBehavior.ERROR_IF_INCOMPLETE)
                .addItem(SubscriptionCreateParams.Item.builder().setPrice(preco).build())
                .build(), stripe.requestOptions("qa-portal-" + clienteStripe));
        assertThat(ativa.getLivemode()).isFalse();
        assertThat(ativa.getStatus()).isEqualTo("active");
        verificarFaturaPaga(empresaId, ativa.getLatestInvoice(), plano);
    }

    private void verificarFaturaPaga(Long empresaId, String faturaId, PlanoAssinatura plano) throws Exception {
        assertThat(faturaId).startsWith("in_");
        var fatura = Invoice.retrieve(faturaId, stripe.requestOptions(null));
        assertThat(fatura.getStatus()).isEqualTo("paid");
        assertThat(fatura.getAmountPaid()).isEqualTo(plano.getPrecoMensal().movePointRight(2).longValueExact());
        verificarWebhookProcessado(fatura.getId(), "invoice.paid");
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM pagamentos_assinaturas
                WHERE empresa_id = ? AND stripe_invoice_id = ? AND status = 'PAGO'
                    AND valor = ? AND moeda = ?
                """, Integer.class, empresaId, fatura.getId(), plano.getPrecoMensal(), plano.getMoeda())).isEqualTo(1);
    }

    private void testarInterfaceAutenticada(String emailDoUsuario, String senha, String plano, String trocarPara, boolean somentePortal)
            throws Exception {
        assertThat(listener).as("A interface de cobrança exige webhooks encaminhados pela Stripe CLI").isNotNull();
        var script = Path.of("..", "FrontEnd", "playwright", "stripe-sandbox.cjs").toAbsolutePath().normalize();
        var comando = new ProcessBuilder("node", "--preserve-symlinks", "--preserve-symlinks-main", script.toString())
                .redirectErrorStream(true);
        comando.environment().keySet().removeIf(nome -> nome.startsWith("STRIPE_") || nome.startsWith("SMTP_")
                || "DEBUG".equals(nome) || "PWDEBUG".equals(nome));
        var navegador = comando.start();
        try {
            try (var entrada = navegador.getOutputStream()) {
                json.writeValue(entrada, Map.of(
                        "sistema", System.getenv("STRIPE_HOMOLOGACAO_WEB"),
                        "api", "http://127.0.0.1:" + porta + contexto,
                        "email", emailDoUsuario, "senha", senha, "plano", plano,
                        "verificarRecusa", !trocarPara.isEmpty(), "trocarPara", trocarPara, "somentePortal", somentePortal));
            }
            assertThat(navegador.waitFor(4, TimeUnit.MINUTES)).as("Tempo da jornada de cobrança").isTrue();
            var saida = new String(navegador.getInputStream().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
            assertThat(navegador.exitValue()).as("Resultado do navegador: %s", saida).isZero();
        } finally {
            if (navegador.isAlive()) navegador.destroyForcibly();
        }
    }

    private void verificarWebhookProcessado(String idAssinatura) throws InterruptedException {
        verificarWebhookProcessado(idAssinatura, "customer.subscription.updated");
    }

    private void verificarWebhookProcessado(String idObjeto, String tipo) throws InterruptedException {
        long limite = System.nanoTime() + TimeUnit.SECONDS.toNanos(25);
        while (System.nanoTime() < limite) {
            if (jdbc.queryForList("""
                        SELECT stripe_event_id FROM eventos_stripe
                        WHERE objeto_id = ? AND tipo_evento = ?
                            AND estado_processamento = 'PROCESSADO'
                    """, String.class, idObjeto, tipo).stream().anyMatch(eventosConfirmados::contains)) return;
            Thread.sleep(250);
        }
        throw new AssertionError("O webhook real não foi processado e confirmado com HTTP 200.");
    }
}
