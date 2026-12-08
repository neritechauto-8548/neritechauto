package com.neritech.saas.portalCliente;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.portalCliente.auth.PortalOutboxDispatcher;
import com.neritech.saas.portalCliente.auth.PortalOutboxService;
import com.neritech.saas.portalCliente.auth.PortalTokens;
import com.neritech.saas.portalCliente.notificacao.PortalNotificacoesService;
import com.neritech.saas.trial.service.DocumentoSegurancaService;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "neritech.identidade.hmac-chave=portal-outbox-test-key-with-more-than-32-characters",
        "neritech.identidade.chave-aes=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "neritech.portal.url-base=https://portal.test.invalid",
        "spring.mail.username=portal-sender@example.invalid",
        "spring.mail.password=",
        "spring.mail.properties.mail.smtp.auth=false",
        "spring.mail.properties.mail.smtp.starttls.enable=false"
})
class PortalOutboxDispatcherIntegrationTest extends AbstractIntegrationTest {
    private static final TestSmtpServer SMTP = iniciarSmtp();

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired @org.springframework.beans.factory.annotation.Qualifier("portalPasswordEncoder") PasswordEncoder senhaPortal;
    @Autowired PortalTokens tokens;
    @Autowired PortalOutboxService outbox;
    @Autowired PortalNotificacoesService notificacoes;
    @Autowired DocumentoSegurancaService protecao;
    @Autowired JavaMailSender mailSender;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder senhaInterna;

    @BeforeEach
    void adiarEventosPendentesDeOutrosTestes() {
        // AbstractIntegrationTest compartilha o PostgreSQL efêmero entre classes; não deixe
        // eventos sintéticos anteriores ocuparem a fila que cada cenário deste teste exercita.
        jdbc.update("""
                UPDATE public.outbox_portal
                SET proxima_tentativa_em=CURRENT_TIMESTAMP + INTERVAL '1 hour'
                WHERE tipo_evento IN ('ALERTA_EMAIL_ALTERADO_PORTAL', 'CONVITE_PORTAL', 'NOTIFICACAO_OPERACIONAL_EMAIL')
                  AND estado IN ('PENDENTE', 'FALHA', 'PROCESSANDO')
                  AND proxima_tentativa_em < CURRENT_TIMESTAMP + INTERVAL '1 hour'
                """);
    }

    @DynamicPropertySource
    static void propriedadesSmtp(DynamicPropertyRegistry registry) {
        registry.add("spring.mail.host", SMTP::host);
        registry.add("spring.mail.port", SMTP::port);
        registry.add("spring.mail.properties.mail.smtp.connectiontimeout", () -> "3000");
        registry.add("spring.mail.properties.mail.smtp.timeout", () -> "3000");
        registry.add("spring.mail.properties.mail.smtp.writetimeout", () -> "3000");
    }

    @AfterAll
    static void pararSmtp() {
        SMTP.close();
    }

    @Test
    void enviaConviteAtivoUmaVezEConservaTokenCifradoNaOutbox() throws Exception {
        String email = email("convite-ativacao");
        ConvitePendente convite = criarConvitePendente(email);
        String url = "https://portal.test.invalid/convite#token=" + convite.token();
        outbox.enfileirarConvite(convite.id(), email, url);
        long eventoId = jdbc.queryForObject("""
                SELECT id FROM public.outbox_portal
                WHERE tipo_evento='CONVITE_PORTAL' AND destinatario_digest=?
                """, Long.class, tokens.hmac("OUTBOX_DESTINATARIO", email));
        String cargaCifrada = jdbc.queryForObject(
                "SELECT payload_cifrado FROM public.outbox_portal WHERE id=?", String.class, eventoId);
        assertThat(cargaCifrada).doesNotContain(email, convite.token());

        int mensagensAntes = SMTP.quantidadeMensagens();
        assertThat(novoDispatcher().processarUmEventoDisponivel()).isTrue();
        String raw = SMTP.proximaMensagem();
        var mensagem = new jakarta.mail.internet.MimeMessage(
                jakarta.mail.Session.getInstance(new Properties()), new ByteArrayInputStream(raw.getBytes(StandardCharsets.UTF_8)));
        assertThat(mensagem.getSubject()).isEqualTo("Seu convite para o Portal do Cliente NERITECH AUTO");
        assertThat(mensagem.getRecipients(jakarta.mail.Message.RecipientType.TO)[0].toString()).contains(email);
        assertThat(mensagem.getContent().toString()).contains(url).contains("criar sua senha");
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes + 1);
        assertThat(jdbc.queryForMap("SELECT estado,tentativas FROM public.outbox_portal WHERE id=?", eventoId))
                .containsEntry("estado", "ENVIADA").containsEntry("tentativas", 1);
        assertThat(novoDispatcher().processarUmEventoDisponivel()).isFalse();
    }

    @Test
    void cancelaConviteRevogadoAntesDeEnviar() {
        String email = email("convite-revogado");
        ConvitePendente convite = criarConvitePendente(email);
        outbox.enfileirarConvite(convite.id(), email,
                "https://portal.test.invalid/convite#token=" + convite.token());
        long eventoId = jdbc.queryForObject("""
                SELECT id FROM public.outbox_portal
                WHERE tipo_evento='CONVITE_PORTAL' AND destinatario_digest=?
                """, Long.class, tokens.hmac("OUTBOX_DESTINATARIO", email));
        jdbc.update("UPDATE public.convites_portal SET estado='REVOGADO', revogado_em=CURRENT_TIMESTAMP WHERE id=?",
                convite.id());
        jdbc.update("UPDATE public.vinculos_portal SET estado='REVOGADO', revogado_em=CURRENT_TIMESTAMP WHERE id=?",
                convite.vinculoId());

        int mensagensAntes = SMTP.quantidadeMensagens();
        assertThat(novoDispatcher().processarUmEventoDisponivel()).isTrue();
        assertThat(jdbc.queryForMap("SELECT estado,ultimo_erro_codigo FROM public.outbox_portal WHERE id=?", eventoId))
                .containsEntry("estado", "CANCELADA").containsEntry("ultimo_erro_codigo", "CONVITE_NAO_ELEGIVEL");
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes);
    }

    @Test
    void enviaAvisoAoEmailAnteriorDepoisDeRevogarTodasAsSessoes() throws Exception {
        int mensagensAntes = SMTP.quantidadeMensagens();
        String emailAnterior = email("anterior");
        String emailNovo = email("novo");
        String senha = "frase segura atual para email portal 2026";
        long contaId = criarConta(emailAnterior, senha);
        String sessaoUm = login(emailAnterior, senha);
        String sessaoDois = login(emailAnterior, senha);

        mvc.perform(post("/v1/portal/auth/alteracao-email/solicitar")
                        .header("Authorization", "Bearer " + sessaoUm)
                        .contentType("application/json")
                        .content(json.writeValueAsString(Map.of("novoEmail", emailNovo, "senhaAtual", senha))))
                .andExpect(status().isAccepted());

        String destinatarioNovoDigest = tokens.hmac("OUTBOX_DESTINATARIO", emailNovo);
        String confirmacaoCifrada = jdbc.queryForObject("""
                SELECT payload_cifrado FROM public.outbox_portal
                WHERE tipo_evento='CONFIRMACAO_EMAIL_PORTAL' AND destinatario_digest=?
                """, String.class, destinatarioNovoDigest);
        JsonNode confirmacao = json.readTree(protecao.decifrar(confirmacaoCifrada));
        String url = confirmacao.path("url").asText();
        String token = url.substring(url.lastIndexOf("#token=") + "#token=".length());
        mvc.perform(post("/v1/portal/auth/alteracao-email/confirmar")
                        .contentType("application/json")
                        .content(json.writeValueAsString(Map.of("token", token))))
                .andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("SELECT email_normalizado FROM public.contas_portal WHERE id=?",
                String.class, contaId)).isEqualTo(emailNovo);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM public.sessoes_portal WHERE conta_id=? AND revogada_em IS NULL",
                Integer.class, contaId)).isZero();
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=? AND estado='PENDENTE'
                """, Integer.class, tokens.hmac("OUTBOX_DESTINATARIO", emailAnterior))).isEqualTo(1);

        PortalOutboxDispatcher dispatcher = novoDispatcher();
        assertThat(dispatcher.processarUmEventoDisponivel()).isTrue();

        String mensagem = SMTP.proximaMensagem();
        assertThat(mensagem).contains(emailAnterior).contains(emailNovo)
                .contains("Aviso de seguranca: endereco de e-mail alterado")
                .contains("Se voce nao solicitou essa alteracao")
                .doesNotContain(token);
        String chaveIdempotencia = jdbc.queryForObject("""
                SELECT chave_idempotencia FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?
                """, String.class, tokens.hmac("OUTBOX_DESTINATARIO", emailAnterior));
        assertThat(mensagem).contains("portal-outbox-" + chaveIdempotencia.trim() + "@neritech.invalid");
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes + 1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?
                  AND estado='ENVIADA' AND processada_em IS NOT NULL AND tentativas=1
                """, Integer.class, tokens.hmac("OUTBOX_DESTINATARIO", emailAnterior))).isEqualTo(1);

        mvc.perform(post("/v1/portal/auth/login").contentType("application/json")
                        .content(json.writeValueAsString(Map.of("email", emailAnterior, "senha", senha))))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/v1/portal/auth/login").contentType("application/json")
                        .content(json.writeValueAsString(Map.of("email", emailNovo, "senha", senha))))
                .andExpect(status().isOk());
        assertThat(sessaoRevogada(sessaoUm)).isTrue();
        assertThat(sessaoRevogada(sessaoDois)).isTrue();
    }

    @Test
    void eventoSoFicaDisponivelParaDespachoDepoisDoCommit() throws Exception {
        String emailAnterior = email("commit-anterior");
        String emailNovo = email("commit-novo");
        String digest = tokens.hmac("OUTBOX_DESTINATARIO", emailAnterior);
        long tokenId = ThreadLocalRandom.current().nextLong(1, Long.MAX_VALUE);
        int mensagensAntes = SMTP.quantidadeMensagens();
        PortalOutboxDispatcher dispatcher = novoDispatcher();

        TransactionTemplate transacaoPrincipal = new TransactionTemplate(transactionManager);
        Boolean despachadoAntesDoCommit = transacaoPrincipal.execute(status -> {
            outbox.enfileirarAvisoEmailAlterado(tokenId, emailAnterior, emailNovo);
            assertThat(jdbc.queryForObject("""
                    SELECT count(*) FROM public.outbox_portal
                    WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=? AND estado='PENDENTE'
                    """, Integer.class, digest)).isEqualTo(1);

            TransactionTemplate transacaoIndependente = new TransactionTemplate(transactionManager);
            transacaoIndependente.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            return transacaoIndependente.execute(statusIndependente -> dispatcher.processarUmEventoDisponivel());
        });

        assertThat(despachadoAntesDoCommit).isFalse();
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes);
        assertThat(jdbc.queryForObject("""
                SELECT estado FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?
                """, String.class, digest)).isEqualTo("PENDENTE");

        assertThat(dispatcher.processarUmEventoDisponivel()).isTrue();
        String mensagem = SMTP.proximaMensagem();
        assertThat(mensagem).contains(emailAnterior).contains(emailNovo);
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes + 1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?
                  AND estado='ENVIADA' AND processada_em IS NOT NULL
                """, Integer.class, digest)).isEqualTo(1);
    }

    @Test
    void retryDeAvisoTransientementeRecusadoEntregaUmaUnicaMensagemComChaveEstavel() throws Exception {
        String emailAnterior = email("retry-anterior");
        String emailNovo = email("retry-novo");
        String digest = tokens.hmac("OUTBOX_DESTINATARIO", emailAnterior);
        int mensagensAntes = SMTP.quantidadeMensagens();
        outbox.enfileirarAvisoEmailAlterado(ThreadLocalRandom.current().nextLong(1, Long.MAX_VALUE),
                emailAnterior, emailNovo);

        String chaveIdempotencia = jdbc.queryForObject("""
                SELECT chave_idempotencia FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?
                """, String.class, digest);
        PortalOutboxDispatcher dispatcher = novoDispatcher();
        SMTP.rejeitarProximaMensagem();

        assertThat(dispatcher.processarUmEventoDisponivel()).isTrue();
        assertThat(jdbc.queryForMap("""
                SELECT estado,tentativas,ultimo_erro_codigo FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?
                """, digest))
                .containsEntry("estado", "PENDENTE")
                .containsEntry("tentativas", 1)
                .containsEntry("ultimo_erro_codigo", "SMTP_FALHA");
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes);

        jdbc.update("""
                UPDATE public.outbox_portal SET proxima_tentativa_em=CURRENT_TIMESTAMP - INTERVAL '1 second'
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?
                """, digest);
        assertThat(dispatcher.processarUmEventoDisponivel()).isTrue();
        String mensagem = SMTP.proximaMensagem();
        assertThat(mensagem).contains("portal-outbox-" + chaveIdempotencia.trim() + "@neritech.invalid")
                .contains(emailAnterior).contains(emailNovo);
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes + 1);
        assertThat(jdbc.queryForMap("""
                SELECT estado,tentativas,ultimo_erro_codigo FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=?
                """, digest))
                .containsEntry("estado", "ENVIADA")
                .containsEntry("tentativas", 2)
                .containsEntry("ultimo_erro_codigo", null);

        assertThat(dispatcher.processarUmEventoDisponivel()).isFalse();
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes + 1);
    }

    @Test
    void alertaDeSegurancaPermaneceAtivoComPreferenciasOperacionaisDesabilitadas() throws Exception {
        String emailAnterior = email("seguranca-preferencias-anterior");
        String emailNovo = email("seguranca-preferencias-novo");
        long contaId = criarConta(emailAnterior, "senha segura da conta com preferências 2026");
        for (String finalidade : java.util.List.of("AGENDAMENTO", "ORCAMENTO", "SERVICO", "RETIRADA", "MANUTENCAO")) {
            for (String canal : java.util.List.of("PORTAL", "EMAIL")) {
                jdbc.update("""
                        INSERT INTO public.preferencias_portal
                            (conta_id, finalidade, canal, habilitada, versao)
                        VALUES (?, ?, ?, false, 1)
                        """, contaId, finalidade, canal);
            }
        }

        int mensagensAntes = SMTP.quantidadeMensagens();
        outbox.enfileirarAvisoEmailAlterado(ThreadLocalRandom.current().nextLong(1, Long.MAX_VALUE),
                emailAnterior, emailNovo);
        assertThat(novoDispatcher().processarUmEventoDisponivel()).isTrue();

        String mensagem = SMTP.proximaMensagem();
        assertThat(mensagem).contains(emailAnterior).contains(emailNovo)
                .contains("Aviso de seguranca: endereco de e-mail alterado");
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntes + 1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.preferencias_portal
                WHERE conta_id=? AND habilitada=false
                """, Integer.class, contaId)).isEqualTo(10);
        assertThat(jdbc.queryForObject("""
                SELECT estado FROM public.outbox_portal
                WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL'
                  AND destinatario_digest=?
                """, String.class, tokens.hmac("OUTBOX_DESTINATARIO", emailAnterior))).isEqualTo("ENVIADA");
    }

    @Test
    void emailOperacionalUsaPreferenciaERevalidaAntesDoDespacho() throws Exception {
        VinculoOperacional vinculo = criarVinculoOperacional(email("operacional"));
        int mensagensAntes = SMTP.quantidadeMensagens();
        notificacoes.registrarEventoOperacional(vinculo.empresaId(), vinculo.clienteId(), "SERVICO",
                "OS:QA:STATUS:1", "Serviço iniciado", "A oficina iniciou o serviço do veículo.",
                "ORDEM_SERVICO", "qa-1");

        String digest = tokens.hmac("OUTBOX_DESTINATARIO", vinculo.email());
        Map<String, Object> pendente = jdbc.queryForMap("""
                SELECT id, estado, payload_cifrado FROM public.outbox_portal
                WHERE tipo_evento='NOTIFICACAO_OPERACIONAL_EMAIL' AND destinatario_digest=?
                """, digest);
        assertThat(pendente.get("estado")).isEqualTo("PENDENTE");
        String payload = (String) pendente.get("payload_cifrado");
        assertThat(payload).doesNotContain(vinculo.email(), "Serviço iniciado");
        assertThat(json.readTree(protecao.decifrar(payload)).path("titulo").asText())
                .isEqualTo("Serviço iniciado");

        PortalOutboxDispatcher dispatcher = novoDispatcher();
        String mensagemEnviada = despacharAte(dispatcher, ((Number) pendente.get("id")).longValue(), digest,
                "ENVIADA", mensagensAntes);
        var mime = new jakarta.mail.internet.MimeMessage(jakarta.mail.Session.getInstance(new Properties()),
                new ByteArrayInputStream(mensagemEnviada.getBytes(StandardCharsets.UTF_8)));
        assertThat(mime.getRecipients(jakarta.mail.Message.RecipientType.TO)[0].toString()).contains(vinculo.email());
        assertThat(mime.getSubject()).isEqualTo("Notificação da oficina");
        assertThat(mime.getContent().toString()).contains("Serviço iniciado")
                .contains("A oficina iniciou o serviço do veículo.");

        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=true
                WHERE conta_id=? AND finalidade='SERVICO' AND canal='EMAIL'
                """, vinculo.contaId());
        notificacoes.registrarEventoOperacional(vinculo.empresaId(), vinculo.clienteId(), "SERVICO",
                "OS:QA:STATUS:2", "Serviço atualizado", "A oficina atualizou o serviço do veículo.",
                "ORDEM_SERVICO", "qa-2");
        long segundoId = jdbc.queryForObject("""
                SELECT id FROM public.outbox_portal
                WHERE tipo_evento='NOTIFICACAO_OPERACIONAL_EMAIL' AND destinatario_digest=?
                  AND chave_idempotencia<>?
                ORDER BY id DESC LIMIT 1
                """, Long.class, digest, jdbc.queryForObject("""
                        SELECT chave_idempotencia FROM public.outbox_portal WHERE id=?
                        """, String.class, ((Number) pendente.get("id")).longValue()));
        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=false
                WHERE conta_id=? AND finalidade='SERVICO' AND canal='EMAIL'
                """, vinculo.contaId());
        int mensagensDepoisDaPrimeira = SMTP.quantidadeMensagens();
        String mensagemCancelada = despacharAte(dispatcher, segundoId, digest, "CANCELADA", mensagensDepoisDaPrimeira);
        assertThat(mensagemCancelada).isEmpty();

        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=true
                WHERE conta_id=? AND finalidade='MANUTENCAO' AND canal='EMAIL'
                """, vinculo.contaId());
        int mensagensAntesDaManutencao = SMTP.quantidadeMensagens();
        notificacoes.registrarEventoOperacional(vinculo.empresaId(), vinculo.clienteId(), "MANUTENCAO",
                "OS:QA:MANUTENCAO:3", "Manutenção atualizada", "A oficina atualizou a manutenção do veículo.",
                "ORDEM_SERVICO", "qa-3");
        long manutencaoId = jdbc.queryForObject("""
                SELECT id FROM public.outbox_portal
                WHERE tipo_evento='NOTIFICACAO_OPERACIONAL_EMAIL' AND destinatario_digest=?
                ORDER BY id DESC LIMIT 1
                """, Long.class, digest);
        String mensagemManutencao = despacharAte(dispatcher, manutencaoId, digest, "ENVIADA",
                mensagensAntesDaManutencao);
        var mimeManutencao = new jakarta.mail.internet.MimeMessage(
                jakarta.mail.Session.getInstance(new Properties()),
                new ByteArrayInputStream(mensagemManutencao.getBytes(StandardCharsets.UTF_8)));
        assertThat(mimeManutencao.getContent().toString()).contains("Manutenção atualizada")
                .contains("A oficina atualizou a manutenção do veículo.");
        assertThat(jdbc.queryForObject("SELECT estado FROM public.outbox_portal WHERE id=?",
                String.class, manutencaoId)).isEqualTo("ENVIADA");
        assertThat(SMTP.quantidadeMensagens()).isEqualTo(mensagensAntesDaManutencao + 1);
    }

    private String despacharAte(PortalOutboxDispatcher dispatcher, long eventoId, String digest,
                                String estadoFinal, int mensagensLidas) throws Exception {
        String mensagemDoEvento = "";
        int mensagensConsumidas = mensagensLidas;
        for (int tentativa = 0; tentativa < 20; tentativa++) {
            String estado = jdbc.queryForObject("SELECT estado FROM public.outbox_portal WHERE id=?",
                    String.class, eventoId);
            if (estadoFinal.equals(estado)) return mensagemDoEvento;
            assertThat(dispatcher.processarUmEventoDisponivel()).as("há eventos elegíveis até processar o evento-alvo")
                    .isTrue();
            while (SMTP.quantidadeMensagens() > mensagensConsumidas) {
                String mensagem = SMTP.proximaMensagem();
                mensagensConsumidas++;
                if (mensagem.contains(digest) || mensagem.contains(destinatarioDoDigest(eventoId))) {
                    mensagemDoEvento = mensagem;
                }
            }
        }
        throw new AssertionError("Evento operacional não atingiu o estado esperado " + estadoFinal + ".");
    }

    private String destinatarioDoDigest(long eventoId) {
        String payload = jdbc.queryForObject("SELECT payload_cifrado FROM public.outbox_portal WHERE id=?",
                String.class, eventoId);
        try {
            return json.readTree(protecao.decifrar(payload)).path("destinatario").asText();
        } catch (Exception erro) {
            throw new AssertionError("Não foi possível ler a carga cifrada do evento de teste.", erro);
        }
    }

    private VinculoOperacional criarVinculoOperacional(String email) {
        String cnpj = "QA" + Long.toString(System.nanoTime(), 36).toUpperCase(Locale.ROOT);
        long empresaId = jdbc.queryForObject("""
                INSERT INTO public.empresa (cnpj,nome_fantasia,razao_social,ativo,data_cadastro,empresa_principal)
                VALUES (?, 'Oficina outbox QA', 'Oficina outbox QA', true, CURRENT_TIMESTAMP, false)
                RETURNING id
                """, Long.class, cnpj);
        comAssinaturaAtiva(jdbc, empresaId);
        GrupoUsuario grupo = grupos.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresaId)
                .comNome("ADMIN").build());
        Usuario usuario = usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresaId)
                .comEmail(email("admin-operacional")).comSenha(senhaInterna.encode("senha interna de teste"))
                .comGrupo(grupo).build());
        long clienteId = jdbc.queryForObject("""
                INSERT INTO public.cliente (empresa_id,tipo_cliente,nome_completo,email,status,data_cadastro,versao)
                VALUES (?, 'PESSOA_FISICA', 'Cliente outbox QA', ?, 'ATIVO', CURRENT_TIMESTAMP, 0)
                RETURNING id
                """, Long.class, empresaId, email);
        long contaId = jdbc.queryForObject("""
                INSERT INTO public.contas_portal (email_normalizado,nome,senha_hash,estado,email_verificado_em)
                VALUES (?, 'Cliente outbox QA', 'hash de teste não usado', 'ATIVA', CURRENT_TIMESTAMP)
                RETURNING id
                """, Long.class, email);
        long vinculoId = jdbc.queryForObject("""
                INSERT INTO public.vinculos_portal (conta_id,empresa_id,cliente_id,email_destino_normalizado,
                    estado,autorizado_por,aceito_em)
                VALUES (?, ?, ?, ?, 'ATIVO', ?, CURRENT_TIMESTAMP)
                RETURNING id
                """, Long.class, contaId, empresaId, clienteId, email, usuario.getId());
        jdbc.update("""
                INSERT INTO public.preferencias_portal (conta_id,finalidade,canal,habilitada,versao)
                SELECT ?, finalidade, canal, true, 1
                FROM (VALUES ('AGENDAMENTO'), ('ORCAMENTO'), ('SERVICO'), ('RETIRADA'), ('MANUTENCAO')) f(finalidade)
                CROSS JOIN (VALUES ('PORTAL'), ('EMAIL')) c(canal)
                """, contaId);
        return new VinculoOperacional(empresaId, clienteId, contaId, vinculoId, email);
    }

    private ConvitePendente criarConvitePendente(String email) {
        String cnpj = "QA" + Long.toString(System.nanoTime(), 36).toUpperCase(Locale.ROOT);
        long empresaId = jdbc.queryForObject("""
                INSERT INTO public.empresa (cnpj,nome_fantasia,razao_social,ativo,data_cadastro,empresa_principal)
                VALUES (?, 'Oficina convite QA', 'Oficina convite QA', true, CURRENT_TIMESTAMP, false)
                RETURNING id
                """, Long.class, cnpj);
        comAssinaturaAtiva(jdbc, empresaId);
        GrupoUsuario grupo = grupos.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresaId)
                .comNome("ADMIN").build());
        Usuario usuario = usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresaId)
                .comEmail(email("admin-convite")).comSenha(senhaInterna.encode("senha interna de teste"))
                .comGrupo(grupo).build());
        long clienteId = jdbc.queryForObject("""
                INSERT INTO public.cliente (empresa_id,tipo_cliente,nome_completo,email,status,data_cadastro,versao)
                VALUES (?, 'PESSOA_FISICA', 'Cliente convite QA', ?, 'ATIVO', CURRENT_TIMESTAMP, 0)
                RETURNING id
                """, Long.class, empresaId, email);
        long vinculoId = jdbc.queryForObject("""
                INSERT INTO public.vinculos_portal (empresa_id,cliente_id,email_destino_normalizado,
                    estado,autorizado_por)
                VALUES (?, ?, ?, 'PENDENTE_ACEITE', ?)
                RETURNING id
                """, Long.class, empresaId, clienteId, email, usuario.getId());
        String token = tokens.gerar();
        long conviteId = jdbc.queryForObject("""
                INSERT INTO public.convites_portal
                    (vinculo_id,finalidade,destinatario_normalizado,token_digest,estado,emitido_por,expira_em)
                VALUES (?, 'ATIVACAO', ?, ?, 'EMITIDO', ?, CURRENT_TIMESTAMP + INTERVAL '72 hours')
                RETURNING id
                """, Long.class, vinculoId, email, tokens.digest(token), usuario.getId());
        return new ConvitePendente(conviteId, vinculoId, token);
    }

    private record VinculoOperacional(long empresaId, long clienteId, long contaId, long vinculoId, String email) { }
    private record ConvitePendente(long id, long vinculoId, String token) { }

    private PortalOutboxDispatcher novoDispatcher() {
        return new PortalOutboxDispatcher(jdbc, tokens, protecao, json, mailSender, "portal-sender@example.invalid");
    }

    private long criarConta(String email, String senha) {
        return jdbc.queryForObject("""
                INSERT INTO public.contas_portal (email_normalizado,nome,senha_hash,estado,email_verificado_em)
                VALUES (?, 'Cliente outbox email', ?, 'ATIVA', CURRENT_TIMESTAMP) RETURNING id
                """, Long.class, email, senhaPortal.encode(senha));
    }

    private String login(String email, String senha) throws Exception {
        String resposta = mvc.perform(post("/v1/portal/auth/login").contentType("application/json")
                        .content(json.writeValueAsString(Map.of("email", email, "senha", senha))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(resposta).path("credencial").asText();
    }

    private boolean sessaoRevogada(String credencial) throws Exception {
        String digest = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(credencial.getBytes(StandardCharsets.UTF_8)));
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT revogada_em IS NOT NULL FROM public.sessoes_portal WHERE credencial_digest=?
                """, Boolean.class, digest));
    }

    private String email(String prefixo) {
        return prefixo + "-" + UUID.randomUUID().toString().replace("-", "") + "@example.invalid";
    }

    private static TestSmtpServer iniciarSmtp() {
        try {
            return new TestSmtpServer();
        } catch (IOException e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    private static final class TestSmtpServer implements AutoCloseable {
        private final ServerSocket server;
        private final ExecutorService executor = Executors.newSingleThreadExecutor(runnable -> {
            Thread thread = new Thread(runnable, "portal-test-smtp");
            thread.setDaemon(true);
            return thread;
        });
        private final BlockingQueue<String> mensagens = new LinkedBlockingQueue<>();
        private final AtomicInteger totalMensagens = new AtomicInteger();
        private final AtomicInteger recusasTemporariasData = new AtomicInteger();

        private TestSmtpServer() throws IOException {
            server = new ServerSocket(0, 10, InetAddress.getLoopbackAddress());
            executor.submit(this::servir);
        }

        private String host() { return server.getInetAddress().getHostAddress(); }
        private int port() { return server.getLocalPort(); }
        private int quantidadeMensagens() { return totalMensagens.get(); }
        private void rejeitarProximaMensagem() { recusasTemporariasData.incrementAndGet(); }

        private String proximaMensagem() throws InterruptedException {
            String mensagem = mensagens.poll(5, TimeUnit.SECONDS);
            if (mensagem == null) throw new AssertionError("O SMTP local não recebeu a mensagem do Portal.");
            return mensagem;
        }

        private void servir() {
            while (!server.isClosed()) {
                try (Socket socket = server.accept();
                     BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
                     BufferedWriter writer = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8))) {
                    socket.setSoTimeout(10000);
                    responder(writer, "220 localhost ESMTP ready");
                    StringBuilder corpo = new StringBuilder();
                    boolean recebendoDados = false;
                    String linha;
                    while ((linha = reader.readLine()) != null) {
                        if (recebendoDados) {
                            if (".".equals(linha)) {
                                mensagens.add(corpo.toString());
                                totalMensagens.incrementAndGet();
                                responder(writer, "250 2.0.0 accepted");
                                recebendoDados = false;
                                continue;
                            }
                            corpo.append(linha.startsWith("..") ? linha.substring(1) : linha).append('\n');
                            continue;
                        }
                        String comando = linha.toUpperCase(Locale.ROOT);
                        if (comando.startsWith("EHLO") || comando.startsWith("HELO")) {
                            responder(writer, "250 localhost");
                        } else if (comando.startsWith("MAIL FROM") || comando.startsWith("RCPT TO")
                                || comando.startsWith("RSET") || comando.startsWith("NOOP")) {
                            responder(writer, "250 2.1.0 ok");
                        } else if (comando.startsWith("DATA")) {
                            if (recusasTemporariasData.getAndUpdate(atual -> Math.max(0, atual - 1)) > 0) {
                                responder(writer, "451 4.3.0 temporary SMTP test failure");
                            } else {
                                responder(writer, "354 end with <CRLF>.<CRLF>");
                                recebendoDados = true;
                            }
                        } else if (comando.startsWith("QUIT")) {
                            responder(writer, "221 2.0.0 bye");
                            break;
                        } else {
                            responder(writer, "250 2.0.0 ok");
                        }
                    }
                } catch (IOException falha) {
                    if (!server.isClosed()) throw new IllegalStateException("Servidor SMTP de teste indisponível.", falha);
                }
            }
        }

        private void responder(BufferedWriter writer, String resposta) throws IOException {
            writer.write(resposta);
            writer.write("\r\n");
            writer.flush();
        }

        @Override
        public void close() {
            try {
                server.close();
            } catch (IOException ignored) { }
            executor.shutdownNow();
        }
    }
}
