package com.neritech.saas.portalCliente;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.trial.service.DocumentoSegurancaService;
import com.neritech.saas.portalCliente.auth.PortalTokens;
import com.neritech.saas.portalCliente.notificacao.PortalNotificacoesService;
import com.neritech.saas.comunicacao.service.EmailSenderService;
import com.neritech.saas.empresa.service.StatusOSProvisioner;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.slf4j.LoggerFactory;

import java.util.Map;
import java.io.ByteArrayOutputStream;
import java.net.ServerSocket;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc(print = org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint.NONE)
@TestPropertySource(properties = {
        "neritech.identidade.hmac-chave=portal-test-only-key-with-more-than-32-characters",
        "neritech.identidade.chave-aes=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "neritech.portal.url-base=https://portal.test.invalid",
        "neritech.cors.allowed-origins=http://127.0.0.1:4200,http://127.0.0.1:4201,http://127.0.0.1:3000,http://127.0.0.1:3001,http://127.0.0.1:3002,http://127.0.0.1:5173,http://127.0.0.1:5174"
})
class PortalConviteIntegrationTest extends AbstractIntegrationTest {
    @LocalServerPort int serverPort;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder senhaInterna;
    @Autowired @Qualifier("portalPasswordEncoder") PasswordEncoder senhaPortal;
    @Autowired DocumentoSegurancaService protecao;
    @Autowired PortalTokens portalTokens;
    @Autowired PortalNotificacoesService notificacoes;
    @org.springframework.boot.test.mock.mockito.SpyBean EmailSenderService emailSender;
    @Autowired StatusOSProvisioner statusOSProvisioner;

    @Test
    void colaboradorAutorizadoEmiteConviteOpacoEAtivacaoCriaSessaoExterna() throws Exception {
        long empresa = empresa("INV");
        String email = "cliente-ativacao-" + empresa + "@example.invalid";
        long cliente = cliente(empresa, email);
        String tokenInterno = login(empresa, "admin-convite-" + empresa + "@example.invalid", "ADMIN");

        var criado = mvc.perform(post("/v1/clientes/{id}/acesso-portal/convites", cliente)
                        .header("Authorization", "Bearer " + tokenInterno)
                        .header("X-Tenant-Id", Long.toString(empresa))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "versaoCadastro", 0))))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.data.estado").value("PENDENTE_ACEITE"))
                .andExpect(jsonPath("$.data.estadoEnvio").value("PENDENTE_ENVIO"))
                .andExpect(jsonPath("$.data.token").doesNotExist())
                .andExpect(jsonPath("$.data.senha").doesNotExist())
                .andReturn();
        String vinculoId = json.readTree(criado.getResponse().getContentAsString()).path("data").path("vinculoId").asText();
        long conviteId = jdbc.queryForObject("select id from convites_portal where vinculo_id=?", Long.class,
                Long.parseLong(vinculoId));
        String chaveIdempotenciaConvite = portalTokens.hmac("OUTBOX_IDEMPOTENCIA", "CONVITE:" + conviteId);
        String cifrado = jdbc.queryForObject("select payload_cifrado from outbox_portal where chave_idempotencia=?",
                String.class, chaveIdempotenciaConvite);
        assertThat(cifrado).doesNotContain(email);
        var payload = json.readTree(protecao.decifrar(cifrado));
        String link = payload.path("url").asText();
        String token = link.substring(link.indexOf("#token=") + "#token=".length());
        assertThat(payload.path("destinatario").asText()).isEqualTo(email);
        assertThat(token).isNotBlank();
        assertThat(jdbc.queryForObject("select token_digest from convites_portal where id=?", String.class, conviteId))
                .isNotEqualTo(token);

        mvc.perform(post("/v1/portal/auth/convite/validar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", token))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.modo").value("ATIVAR"));
        assertThat(jdbc.queryForObject("select estado from convites_portal where id=?", String.class, conviteId))
                .isEqualTo("EMITIDO");

        var ativado = mvc.perform(post("/v1/portal/auth/ativar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", token, "nome", "Cliente Ativado",
                                "senha", "frase de acesso do cliente 2026", "aceite", true))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.sessao.conta.email").value(email))
                .andExpect(jsonPath("$.sessao.oficinas.length()", org.hamcrest.Matchers.is(1)))
                .andReturn();
        String credential = json.readTree(ativado.getResponse().getContentAsString()).path("credencial").asText();
        long contaId = jdbc.queryForObject("select id from contas_portal where email_normalizado=?", Long.class, email);
        assertThat(senhaPortal.matches("frase de acesso do cliente 2026",
                jdbc.queryForObject("select senha_hash from contas_portal where id=?", String.class, contaId))).isTrue();
        assertThat(jdbc.queryForObject("select estado from vinculos_portal where id=?", String.class,
                Long.parseLong(vinculoId))).isEqualTo("ATIVO");
        assertThat(jdbc.queryForObject("select estado from convites_portal where id=?", String.class, conviteId))
                .isEqualTo("CONSUMIDO");
        mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + credential))
                .andExpect(status().isOk()).andExpect(jsonPath("$.conta.email").value(email));
    }

    @Test
    void aposTransferenciaVeiculoFicaVisivelSomenteAoProprietarioAtualDoPortal() throws Exception {
        long empresaId = empresa("PROJ-TRANSFERENCIA");
        String adminEmail = "admin-proj-transferencia-" + empresaId + "@example.invalid";
        String admin = login(empresaId, adminEmail, "ADMIN");
        String emailAnterior = "proprietario-anterior-proj-" + empresaId + "@example.invalid";
        String emailAtual = "proprietario-atual-proj-" + empresaId + "@example.invalid";
        String nomeAnterior = "Nome anterior confidencial " + empresaId;
        long clienteAnteriorId = cliente(empresaId, emailAnterior);
        long clienteAtualId = cliente(empresaId, emailAtual);
        jdbc.update("update cliente set nome_completo=? where id=?", nomeAnterior, clienteAnteriorId);
        String vinculoAnterior = emitirConvite(admin, empresaId, clienteAnteriorId, emailAnterior);
        String vinculoAtual = emitirConvite(admin, empresaId, clienteAtualId, emailAtual);
        String credencialAnterior = ativarVinculoPortal(vinculoAnterior, "Proprietário anterior", "frase antiga 2026");
        String credencialAtual = ativarVinculoPortal(vinculoAtual, "Proprietário atual", "frase atual 2026");
        String placa = "PRJ" + Long.toString(empresaId, 36).toUpperCase();
        long veiculoId = jdbc.queryForObject("""
                insert into public.veiculos
                    (empresa_id, cliente_id, placa, marca_informada, modelo_informado,
                     versao_informada, ano_fabricacao_informado, ano_modelo_informado,
                     quilometragem_atual, status, data_cadastro)
                values (?, ?, ?, 'Marca Transferida', 'Modelo Transferido', 'Versão QA',
                        2020, 2021, 1000, 'ATIVO', current_timestamp)
                returning id
                """, Long.class, empresaId, clienteAnteriorId, placa);

        mvc.perform(put("/v1/veiculos/{id}", veiculoId)
                        .header("Authorization", "Bearer " + admin)
                        .header("X-Tenant-Id", Long.toString(empresaId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", clienteAtualId, "placa", placa,
                                "quilometragemAtual", 1000))))
                .andExpect(status().isOk());

        assertThat(jdbc.queryForObject("select cliente_id from veiculos where empresa_id=? and id=?",
                Long.class, empresaId, veiculoId)).isEqualTo(clienteAtualId);
        assertThat(jdbc.queryForObject("""
                select count(*) from historico_proprietarios_veiculos
                where empresa_id=? and veiculo_id=? and cliente_anterior_id=? and cliente_novo_id=?
                """, Integer.class, empresaId, veiculoId, clienteAnteriorId, clienteAtualId)).isEqualTo(1);

        var atual = mvc.perform(get("/v1/portal/veiculos")
                        .header("Authorization", "Bearer " + credencialAtual)
                        .header("X-Portal-Vinculo", vinculoAtual))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].placa").value(placa)).andReturn();
        String respostaAtual = atual.getResponse().getContentAsString();
        assertThat(respostaAtual).doesNotContain(nomeAnterior, emailAnterior, "clienteAnteriorId", "historicoProprietarios");

        mvc.perform(get("/v1/portal/veiculos")
                        .header("Authorization", "Bearer " + credencialAnterior)
                        .header("X-Portal-Vinculo", vinculoAnterior))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0))
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void emissaoExigePermissaoVinculoDoTenantVersaoEEmailPrincipal() throws Exception {
        long empresaA = empresa("A");
        long empresaB = empresa("B");
        String email = "cliente-permissao-" + empresaA + "@example.invalid";
        long clienteA = cliente(empresaA, email);
        long clienteB = cliente(empresaB, "outro-" + empresaB + "@example.invalid");
        String adminA = login(empresaA, "admin-portal-" + empresaA + "@example.invalid", "ADMIN");
        String leitorA = login(empresaA, "leitor-portal-" + empresaA + "@example.invalid", "LEITOR");

        mvc.perform(post("/v1/clientes/{id}/acesso-portal/convites", clienteA)
                        .header("Authorization", "Bearer " + leitorA)
                        .header("X-Tenant-Id", Long.toString(empresaA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "versaoCadastro", 0))))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/clientes/{id}/acesso-portal/convites", clienteB)
                        .header("Authorization", "Bearer " + adminA)
                        .header("X-Tenant-Id", Long.toString(empresaA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", "outro-" + empresaB + "@example.invalid", "versaoCadastro", 0))))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/clientes/{id}/acesso-portal/convites", clienteA)
                        .header("Authorization", "Bearer " + adminA)
                        .header("X-Tenant-Id", Long.toString(empresaA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "versaoCadastro", 99))))
                .andExpect(status().isConflict());
        mvc.perform(post("/v1/clientes/{id}/acesso-portal/convites", clienteA)
                        .header("Authorization", "Bearer " + adminA)
                        .header("X-Tenant-Id", Long.toString(empresaA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", "nao-e-o-contato-" + empresaA + "@example.invalid",
                                "versaoCadastro", 0))))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select count(*) from vinculos_portal where empresa_id in (?, ?)",
                Integer.class, empresaA, empresaB)).isZero();
    }

    @Test
    void contaExistenteAceitaMultiplosVinculosERevogacaoNaoAlteraOsDemais() throws Exception {
        long empresaA = empresa("MA");
        long empresaB = empresa("MB");
        String email = "cliente-multioficina-" + empresaA + "@example.invalid";
        String senha = "frase externa compartilhada 2026";
        jdbc.update("""
                insert into contas_portal(email_normalizado,nome,senha_hash,estado,email_verificado_em)
                values (?, 'Conta Multioficina', ?, 'ATIVA', current_timestamp)
                """, email, senhaPortal.encode(senha));
        String hashSenhaAntesDoAceite = jdbc.queryForObject(
                "select senha_hash from contas_portal where email_normalizado=?", String.class, email);
        long clienteA = cliente(empresaA, email);
        long clienteB = cliente(empresaB, email);
        String adminA = login(empresaA, "admin-multi-a-" + empresaA + "@example.invalid", "ADMIN");
        String adminB = login(empresaB, "admin-multi-b-" + empresaB + "@example.invalid", "ADMIN");

        String vinculoA = emitirConvite(adminA, empresaA, clienteA, email);
        String tokenA = tokenOutbox(Long.parseLong(vinculoA));
        String vinculoB = emitirConvite(adminB, empresaB, clienteB, email);
        String tokenB = tokenOutbox(Long.parseLong(vinculoB));

        mvc.perform(post("/v1/portal/auth/convite/validar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", tokenA))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.modo").value("AUTENTICAR"));
        String outraEmail = "outra-conta-" + empresaA + "@example.invalid";
        jdbc.update("""
                insert into contas_portal(email_normalizado,nome,senha_hash,estado,email_verificado_em)
                values (?, 'Outra Conta', ?, 'ATIVA', current_timestamp)
                """, outraEmail, senhaPortal.encode("outra frase externa 2026"));
        String credencialErrada = loginPortal(outraEmail, "outra frase externa 2026");
        mvc.perform(post("/v1/portal/convites/aceitar").header("Authorization", "Bearer " + credencialErrada)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("token", tokenA))))
                .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("select estado from convites_portal where token_digest=?", String.class,
                tokensDigest(tokenA))).isEqualTo("EMITIDO");

        String credencial = loginPortal(email, senha);
        mvc.perform(post("/v1/portal/convites/aceitar").header("Authorization", "Bearer " + credencial)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("token", tokenA))))
                .andExpect(status().isNoContent());
        mvc.perform(post("/v1/portal/convites/aceitar").header("Authorization", "Bearer " + credencial)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("token", tokenB))))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select senha_hash from contas_portal where email_normalizado=?", String.class, email))
                .isEqualTo(hashSenhaAntesDoAceite);
        mvc.perform(get("/v1/portal/oficinas").header("Authorization", "Bearer " + credencial))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()", org.hamcrest.Matchers.is(2)));

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                        "/v1/clientes/{clienteId}/acesso-portal/{vinculoId}/estado", clienteA, vinculoA)
                        .header("Authorization", "Bearer " + adminA).header("X-Tenant-Id", Long.toString(empresaA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("estado", "REVOGADO", "motivo", "Solicitação do cliente"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.estado").value("REVOGADO"));
        assertThat(jdbc.queryForObject("select estado from vinculos_portal where id=?", String.class,
                Long.parseLong(vinculoA))).isEqualTo("REVOGADO");
        assertThat(jdbc.queryForObject("select estado from vinculos_portal where id=?", String.class,
                Long.parseLong(vinculoB))).isEqualTo("ATIVO");
        assertThat(jdbc.queryForObject("select estado from convites_portal where vinculo_id=?", String.class,
                Long.parseLong(vinculoA))).isEqualTo("CONSUMIDO");
        mvc.perform(post("/v1/portal/auth/convite/validar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", tokenA))))
                .andExpect(status().isGone());
        mvc.perform(get("/v1/portal/oficinas").header("Authorization", "Bearer " + credencial))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()", org.hamcrest.Matchers.is(1)))
                .andExpect(jsonPath("$[0].vinculoId").value(vinculoB));

        String novoVinculoA = emitirConvite(adminA, empresaA, clienteA, email);
        assertThat(novoVinculoA).isNotEqualTo(vinculoA);
        assertThat(jdbc.queryForObject("select estado from vinculos_portal where id=?", String.class,
                Long.parseLong(novoVinculoA))).isEqualTo("PENDENTE_ACEITE");

        String emailPendente = "convite-revogado-" + empresaA + "@example.invalid";
        long clientePendente = cliente(empresaA, emailPendente);
        String vinculoPendente = emitirConvite(adminA, empresaA, clientePendente, emailPendente);
        String tokenPendente = tokenOutbox(Long.parseLong(vinculoPendente));
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                        "/v1/clientes/{clienteId}/acesso-portal/{vinculoId}/estado", clientePendente, vinculoPendente)
                        .header("Authorization", "Bearer " + adminA).header("X-Tenant-Id", Long.toString(empresaA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("estado", "REVOGADO", "motivo", "Convite cancelado"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.estado").value("REVOGADO"));
        mvc.perform(post("/v1/portal/auth/convite/validar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", tokenPendente))))
                .andExpect(status().isGone());
        assertThat(jdbc.queryForObject("select estado from convites_portal where vinculo_id=?", String.class,
                Long.parseLong(vinculoPendente))).isEqualTo("REVOGADO");
    }

    @Test
    @Timeout(value = 45, unit = TimeUnit.SECONDS)
    void aceiteConcorrenteDoMesmoConviteConsomeUmaUnicaVez() throws Exception {
        PortalLinkAtivo conta = criarVinculoAtivo("CONVITE-RACE");
        long empresaNova = empresa("CONVITE-RACE-B");
        long clienteNovo = cliente(empresaNova, conta.email());
        String adminNovo = login(empresaNova, "admin-convite-race-" + empresaNova + "@example.invalid", "ADMIN");
        String vinculo = emitirConvite(adminNovo, empresaNova, clienteNovo, conta.email());
        String token = tokenOutbox(Long.parseLong(vinculo));
        long conviteId = jdbc.queryForObject("select id from convites_portal where token_digest=?", Long.class,
                tokensDigest(token));

        HttpRequest primeira = requestPostJson("/v1/portal/convites/aceitar", Map.of(
                "Authorization", "Bearer " + conta.credencial()), Map.of("token", token));
        HttpRequest segunda = requestPostJson("/v1/portal/convites/aceitar", Map.of(
                "Authorization", "Bearer " + conta.credencial()), Map.of("token", token));
        List<HttpResponse<String>> respostas = postarEmParalelo(primeira, segunda);
        List<Integer> codigos = respostas.stream().map(HttpResponse::statusCode).toList();
        assertThat(codigos.stream().filter(codigo -> codigo == 204).count()).isEqualTo(1);
        assertThat(codigos.stream().filter(codigo -> codigo >= 400).count()).isEqualTo(1);
        assertThat(codigos.stream().filter(codigo -> codigo >= 400).findFirst().orElseThrow()).isIn(409, 410);
        assertThat(jdbc.queryForObject("select estado from convites_portal where id=?", String.class, conviteId))
                .isEqualTo("CONSUMIDO");
        assertThat(jdbc.queryForObject("select count(*) from auditoria_portal where vinculo_id=? and acao='VINCULO_ACEITO'",
                Integer.class, Long.parseLong(vinculo))).isEqualTo(1);
        assertThat(jdbc.queryForObject("select estado from vinculos_portal where id=?", String.class,
                Long.parseLong(vinculo))).isEqualTo("ATIVO");
        assertThat(jdbc.queryForObject("select versao from vinculos_portal where id=?", Integer.class,
                Long.parseLong(vinculo))).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from contas_portal where email_normalizado=?", Integer.class,
                conta.email())).isEqualTo(1);
    }

    @Test
    void vinculoESeletorNaoConfiavelIsolaVeiculosEEstadosInativosBloqueiamDados() throws Exception {
        PortalLinkAtivo oficinaA = criarVinculoAtivo("ESCOPO-A");
        PortalLinkAtivo oficinaB = criarVinculoAtivo("ESCOPO-B");
        criarVeiculo(oficinaA, "AAA1A11", "Marca A", "Modelo A");
        criarVeiculo(oficinaB, "BBB2B22", "Marca B", "Modelo B");

        mvc.perform(get("/v1/portal/veiculos").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("page", "0").param("size", "10"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].placa").value("AAA1A11"))
                .andExpect(jsonPath("$.items[0].marca").value("Marca A"))
                .andExpect(jsonPath("$.items[0].imagemDocumentoId").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.items[0].quilometragemRegistradaEm").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.items[0].observacoes").doesNotExist());
        mvc.perform(get("/v1/portal/veiculos").header("Authorization", "Bearer " + oficinaB.credencial())
                        .header("X-Portal-Vinculo", oficinaB.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].placa").value("BBB2B22"));

        mvc.perform(get("/v1/portal/veiculos").header("Authorization", "Bearer " + oficinaA.credencial()))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/v1/portal/veiculos").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", "vinculo-inventado"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/v1/portal/veiculos").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaB.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos").header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/v1/portal/oficinas/{idVinculo}/selecionar", oficinaB.vinculoId())
                        .header("Authorization", "Bearer " + oficinaA.credencial()))
                .andExpect(status().isNotFound());

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                        "/v1/clientes/{clienteId}/acesso-portal/{vinculoId}/estado",
                        oficinaA.clienteId(), oficinaA.vinculoId())
                        .header("Authorization", "Bearer " + oficinaA.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("estado", "SUSPENSO"))))
                .andExpect(status().isOk());
        mvc.perform(get("/v1/portal/veiculos").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/portal/veiculos").header("Authorization", "Bearer " + oficinaB.credencial())
                        .header("X-Portal-Vinculo", oficinaB.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].placa").value("BBB2B22"));

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                        "/v1/clientes/{clienteId}/acesso-portal/{vinculoId}/estado",
                        oficinaB.clienteId(), oficinaB.vinculoId())
                        .header("Authorization", "Bearer " + oficinaB.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaB.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("estado", "REVOGADO", "motivo", "Acesso encerrado"))))
                .andExpect(status().isOk());
        mvc.perform(get("/v1/portal/veiculos").header("Authorization", "Bearer " + oficinaB.credencial())
                        .header("X-Portal-Vinculo", oficinaB.vinculoId()))
                .andExpect(status().isForbidden());
    }

    @Test
    void recepcaoFisicaNaoUsaEntradaPlanejadaEPortalExibeSomenteEventoConfirmado() throws Exception {
        PortalLinkAtivo oficinaA = criarVinculoAtivo("PAT-A");
        PortalLinkAtivo oficinaB = criarVinculoAtivo("PAT-B");
        long veiculoA = criarVeiculo(oficinaA, "PAT1A11", "Marca A", "Modelo A");
        long veiculoB = criarVeiculo(oficinaB, "PAT2B22", "Marca B", "Modelo B");
        long funcionarioId = jdbc.queryForObject("""
                insert into funcionarios(empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA pátio',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficinaA.empresaId(), "PAT" + oficinaA.empresaId());
        long statusId = jdbc.queryForObject("""
                insert into status_os(empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,data_cadastro)
                values (?,'Em andamento QA','PAT_QA',false,false,true,now()) returning id
                """, Long.class, oficinaA.empresaId());
        java.time.LocalDateTime entradaPlanejada = java.time.LocalDateTime.now().plusDays(2).withNano(0);
        var criado = mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficinaA.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficinaA.clienteId(),
                                "veiculoId", veiculoA, "orcamentistaId", funcionarioId,
                                "statusOSId", statusId, "dataEntrada", entradaPlanejada,
                                "saidaPrevista", entradaPlanejada.plusHours(2), "gerarOrdemServico", false))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.recepcaoRealEm").doesNotExist())
                .andReturn();
        long atividadeId = json.readTree(criado.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=? and id=? and ordem_servico_id is null",
                Integer.class, oficinaA.empresaId(), atividadeId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id=? and veiculo_id=?",
                Integer.class, oficinaA.empresaId(), veiculoA)).isZero();

        mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoA)
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.placa").value("PAT1A11"))
                .andExpect(jsonPath("$.recepcoes").isEmpty());
        mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoA)
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoA)
                        .header("Authorization", "Bearer " + oficinaB.credencial())
                        .header("X-Portal-Vinculo", oficinaB.vinculoId()))
                .andExpect(status().isNotFound());

        String somenteLeitura = login(oficinaA.empresaId(),
                "leitor-patio-" + oficinaA.empresaId() + "@example.invalid", "LEITOR");
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + somenteLeitura)
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId())))
                .andExpect(status().isForbidden());

        var recepcao = mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficinaA.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.recepcaoRealEm").isNotEmpty())
                .andReturn();
        String instanteRecebido = json.readTree(recepcao.getResponse().getContentAsString())
                .path("data").path("recepcaoRealEm").asText();
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficinaA.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.recepcaoRealEm").value(instanteRecebido));
        assertThat(jdbc.queryForObject("""
                select count(*) from patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='RECEBIDA'
                """, Integer.class, oficinaA.empresaId(), atividadeId)).isEqualTo(1);

        String respostaPortal = mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoA)
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.placa").value("PAT1A11"))
                .andExpect(jsonPath("$.recepcoes.length()").value(1))
                .andExpect(jsonPath("$.recepcoes[0].recebidaEm").value(instanteRecebido))
                .andReturn().getResponse().getContentAsString();
        assertThat(respostaPortal).doesNotContain("dataEntrada", "saidaPrevista", "observacaoInicial", "empresaId",
                "atividadeId", "numeroOS", "ordemServicoId", "ordens_servico");
        assertThat(instanteRecebido).isNotEqualTo(entradaPlanejada.toString());
    }

    @Test
    void ordemDeServicoSemAtividadeDePatioNaoCriaRecepcaoNoPortal() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT-OS");
        long veiculoId = criarVeiculo(oficina, "POS3S33", "Marca OS", "Modelo OS");
        String numeroOs = "PATOS-" + oficina.empresaId();
        long osId = jdbc.queryForObject("""
                insert into ordens_servico(empresa_id,numero_os,cliente_id,veiculo_id,tipo_os,valor_total,data_cadastro)
                values (?,?,?,?,'MANUTENCAO',10,now()) returning id
                """, Long.class, oficina.empresaId(), numeroOs, oficina.clienteId(), veiculoId);
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where id=?", Integer.class, osId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=? and veiculo_id=?",
                Integer.class, oficina.empresaId(), veiculoId)).isZero();

        String resposta = mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.placa").value("POS3S33"))
                .andExpect(jsonPath("$.recepcoes").isEmpty())
                .andReturn().getResponse().getContentAsString();
        assertThat(resposta).doesNotContain(numeroOs, "dataAbertura", "dataEntrada", "numeroOS");
    }

    @Test
    void orcamentosExigemVinculoAtivoOcultamRascunhosEIsolamClientes() throws Exception {
        PortalLinkAtivo oficinaA = criarVinculoAtivo("OQA");
        PortalLinkAtivo oficinaB = criarVinculoAtivo("OQB");
        long veiculoA = criarVeiculo(oficinaA, "OQA1A11", "Marca A", "Modelo A");
        long veiculoB = criarVeiculo(oficinaB, "OQB2B22", "Marca B", "Modelo B");

        long enviadoA = criarOrcamento(oficinaA, veiculoA, "Freio dianteiro", true);
        criarOrcamento(oficinaA, veiculoA, "Rascunho invisível", false);
        long enviadoA2 = criarOrcamento(oficinaA, veiculoA, "Alternador", true);
        long enviadoB = criarOrcamento(oficinaB, veiculoB, "Revisão motor", true);

        var listaA = mvc.perform(get("/v1/portal/orcamentos")
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("page", "0").param("size", "1")
                        .param("status", "aguardando").param("q", "alternador"))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].id").value(Long.toString(enviadoA2)))
                .andExpect(jsonPath("$.items[0].status").value("AGUARDANDO"))
                .andExpect(jsonPath("$.items[0].oficina").value(org.hamcrest.Matchers.containsString("OQA")))
                .andReturn();
        String corpoLista = listaA.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(corpoLista).doesNotContain("tokenClienteHash", "documentoCliente", "ipResposta", "senha");

        mvc.perform(get("/v1/portal/orcamentos").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("page", "0").param("size", "1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items[0].id").value(Long.toString(enviadoA2)));
        mvc.perform(get("/v1/portal/orcamentos").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("page", "1").param("size", "1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items[0].id").value(Long.toString(enviadoA)));
        mvc.perform(get("/v1/portal/orcamentos").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("status", "DESCONHECIDO"))
                .andExpect(status().isBadRequest());

        mvc.perform(get("/v1/portal/orcamentos/{id}", enviadoA)
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orcamento.id").value(Long.toString(enviadoA)))
                .andExpect(jsonPath("$.orcamento.placa").value("OQA1A11"))
                .andExpect(jsonPath("$.itens.length()").value(1))
                .andExpect(jsonPath("$.itens[0].descricao").value("Serviço sintético do Portal"))
                .andExpect(jsonPath("$.itens[0].valorTotal").value(125.0))
                .andExpect(jsonPath("$.orcamento.tokenClienteHash").doesNotExist())
                .andExpect(jsonPath("$.orcamento.documentoCliente").doesNotExist());
        mvc.perform(get("/v1/portal/orcamentos/{id}", enviadoB)
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/orcamentos")
                        .header("Authorization", "Bearer " + oficinaB.credencial())
                        .header("X-Portal-Vinculo", oficinaB.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].id").value(Long.toString(enviadoB)))
                .andExpect(jsonPath("$.items[0].placa").value("OQB2B22"));
        mvc.perform(get("/v1/portal/orcamentos").header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void expiracaoNoLimiteECancelamentoImpedemDecisaoPortalELegada() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ORCSTATE");
        long veiculo = criarVeiculo(oficina, "ORS8S88", "Marca Estado", "Modelo Estado");

        long propostaExpirada = criarOrcamento(oficina, veiculo, "Orçamento expira no limite", false);
        long itemExpirado = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?",
                Long.class, propostaExpirada);
        String tokenExpirado = publicarOrcamento(oficina, propostaExpirada);
        var limiteExpiracao = java.time.LocalDateTime.now();
        jdbc.update("update propostas_orcamento set token_expira_em=? where id=?",
                java.sql.Timestamp.valueOf(limiteExpiracao), propostaExpirada);
        assertThat(jdbc.queryForObject("select token_expira_em from propostas_orcamento where id=?",
                java.time.LocalDateTime.class, propostaExpirada)).isBefore(java.time.LocalDateTime.now());
        var decisaoExpirada = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", itemExpirado, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaExpirada)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "expired-boundary-0001")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(decisaoExpirada)))
                .andExpect(status().isGone());
        mvc.perform(get("/v1/propostas-orcamento/publico/{token}", tokenExpirado)).andExpect(status().isBadRequest());
        var respostaExpirada = Map.of("nome", "Cliente ORCSTATE", "documento", "529.982.247-25",
                "itens", java.util.List.of(Map.of("itemId", itemExpirado, "aprovado", true)));
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenExpirado)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(respostaExpirada)))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                Integer.class, propostaExpirada)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_respostas_publicas where proposta_id=?",
                Integer.class, propostaExpirada)).isZero();

        long propostaCancelada = criarOrcamento(oficina, veiculo, "Orçamento cancelado", false);
        long itemCancelado = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?",
                Long.class, propostaCancelada);
        String tokenCancelado = publicarOrcamento(oficina, propostaCancelada);
        jdbc.update("update propostas_orcamento set status='CANCELADO' where id=?", propostaCancelada);
        mvc.perform(get("/v1/portal/orcamentos").header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).param("status", "CANCELADO"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].id").value(Long.toString(propostaCancelada)))
                .andExpect(jsonPath("$.items[0].status").value("CANCELADO"));
        mvc.perform(get("/v1/portal/orcamentos/{id}", propostaCancelada)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.orcamento.status").value("CANCELADO"));
        var decisaoCancelada = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", itemCancelado, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaCancelada)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "cancelled-quote-0001")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(decisaoCancelada)))
                .andExpect(status().isConflict());
        var respostaCancelada = Map.of("nome", "Cliente ORCSTATE", "documento", "529.982.247-25",
                "itens", java.util.List.of(Map.of("itemId", itemCancelado, "aprovado", true)));
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", tokenCancelado)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(respostaCancelada)))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                Integer.class, propostaCancelada)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_respostas_publicas where proposta_id=?",
                Integer.class, propostaCancelada)).isZero();
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id=?", String.class,
                propostaCancelada)).isEqualTo("CANCELADO");
    }

    @Test
    void calculosMonetariosRespeitamEscalaPersistenciaEConsistenciaDosTotais() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ORCMONEY");
        long veiculo = criarVeiculo(oficina, "ORM7M77", "Marca Valores", "Modelo Valores");
        long propostaId = criarOrcamento(oficina, veiculo, "Precisão monetária", false);
        Map<String, Object> request = Map.of("tipoItem", "SERVICO", "descricao", "Linha fracionada",
                "quantidade", new BigDecimal("3.00"), "valorUnitario", new BigDecimal("1.2354"),
                "descontoPercentual", new BigDecimal("10.00"), "descontoValor", new BigDecimal("0.03"),
                "temporario", true, "tempoPrevistoMinutos", 10);
        var criado = mvc.perform(post("/v1/propostas-orcamento/{id}/itens", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request)))
                .andExpect(status().isCreated()).andReturn();
        var dadosCriados = json.readTree(criado.getResponse().getContentAsString()).path("data");
        var linha = dadosCriados.path("itens").get(1);
        long itemId = linha.path("id").asLong();
        assertThat(linha.path("valorUnitario").decimalValue()).isEqualByComparingTo("1.2354");
        assertThat(linha.path("descontoValor").decimalValue()).isEqualByComparingTo("0.40");
        assertThat(linha.path("valorFinal").decimalValue()).isEqualByComparingTo("3.31");
        assertThat(dadosCriados.path("totalServicos").decimalValue()).isEqualByComparingTo("128.31");
        assertThat(dadosCriados.path("totalDesconto").decimalValue()).isEqualByComparingTo("0.40");

        var linhaPersistida = jdbc.queryForMap("""
                select quantidade, valor_unitario, desconto_percentual, desconto_valor, valor_final
                from itens_proposta_orcamento where id=? and proposta_id=?
                """, itemId, propostaId);
        assertThat((BigDecimal) linhaPersistida.get("valor_final")).isEqualByComparingTo("3.31");
        assertThat((BigDecimal) linhaPersistida.get("desconto_valor")).isEqualByComparingTo("0.40");
        assertThat(jdbc.queryForObject("select sum(valor_final) from itens_proposta_orcamento where proposta_id=? and tipo_item='SERVICO'",
                BigDecimal.class, propostaId)).isEqualByComparingTo("128.31");
        assertThat(jdbc.queryForObject("select total_desconto from propostas_orcamento where id=?",
                BigDecimal.class, propostaId)).isEqualByComparingTo("0.40");
        assertThat(jdbc.queryForObject("select valor_total from propostas_orcamento where id=?",
                BigDecimal.class, propostaId)).isEqualByComparingTo("128.31");
        mvc.perform(get("/v1/propostas-orcamento/{id}", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itens[1].valorFinal").value(3.31))
                .andExpect(jsonPath("$.data.totalServicos").value(128.31))
                .andExpect(jsonPath("$.data.totalDesconto").value(0.40));

        for (Map<String, Object> invalid : List.<Map<String, Object>>of(
                itemRequest("1.001", "1.00", "0", "0"),
                itemRequest("1.00", "1.23456", "0", "0"),
                itemRequest("1.00", "1.00", "10.001", "0"),
                itemRequest("1.00", "1.00", "0", "0.001"))) {
            mvc.perform(post("/v1/propostas-orcamento/{id}/itens", propostaId)
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(invalid)))
                    .andExpect(status().isUnprocessableEntity());
        }
        for (Map<String, Object> invalid : List.<Map<String, Object>>of(
                Map.of("quantidade", new BigDecimal("1.001"), "descontoPercentual", BigDecimal.ZERO,
                        "descontoValor", BigDecimal.ZERO),
                Map.of("quantidade", BigDecimal.ONE, "descontoPercentual", new BigDecimal("10.001"),
                        "descontoValor", BigDecimal.ZERO),
                Map.of("quantidade", BigDecimal.ONE, "descontoPercentual", BigDecimal.ZERO,
                        "descontoValor", new BigDecimal("0.001")))) {
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                            "/v1/propostas-orcamento/{id}/itens/{itemId}", propostaId, itemId)
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(invalid)))
                    .andExpect(status().isUnprocessableEntity());
        }
        assertThat(jdbc.queryForObject("select count(*) from itens_proposta_orcamento where proposta_id=?",
                Integer.class, propostaId)).isEqualTo(2);
    }

    @Test
    void alteracaoDoCatalogoNaoAlteraItemNemSnapshotPublicado() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ORCSNAP");
        long veiculo = criarVeiculo(oficina, "ORS6S66", "Marca Snapshot", "Modelo Snapshot");
        long propostaId = criarOrcamento(oficina, veiculo, "Snapshot de catálogo", false);
        long servicoId = jdbc.queryForObject("""
                insert into servicos(id, empresa_id, nome, preco_base, ativo, data_cadastro, data_atualizacao)
                values (nextval('public.servicos_id_seq'), ?, 'Diagnostico original', 40.00, true, now(), now())
                returning id
                """, Long.class, oficina.empresaId());
        var criado = mvc.perform(post("/v1/propostas-orcamento/{id}/itens", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("tipoItem", "SERVICO", "servicoId", servicoId,
                                "temporario", false, "quantidade", new BigDecimal("2.00"),
                                "descontoPercentual", BigDecimal.ZERO, "descontoValor", BigDecimal.ZERO,
                                "tempoPrevistoMinutos", 30))))
                .andExpect(status().isCreated()).andReturn();
        var resposta = json.readTree(criado.getResponse().getContentAsString()).path("data");
        var linhaCatalogo = resposta.path("itens").get(1);
        long itemId = linhaCatalogo.path("id").asLong();
        assertThat(linhaCatalogo.path("descricao").asText()).isEqualTo("Diagnostico original");
        assertThat(linhaCatalogo.path("valorUnitario").decimalValue()).isEqualByComparingTo("40.00");
        assertThat(linhaCatalogo.path("valorFinal").decimalValue()).isEqualByComparingTo("80.00");

        publicarOrcamento(oficina, propostaId);
        long revisaoId = jdbc.queryForObject("select id from propostas_orcamento_revisoes where proposta_id=? and numero_revisao=1",
                Long.class, propostaId);
        String snapshotAntes = jdbc.queryForObject("select snapshot::text from propostas_orcamento_revisoes where id=?",
                String.class, revisaoId);
        String hashAntes = jdbc.queryForObject("select snapshot_sha256 from propostas_orcamento_revisoes where id=?",
                String.class, revisaoId).trim();
        var catalogoAntes = json.readTree(snapshotAntes).path("itens").get(1);
        assertThat(catalogoAntes.path("descricao").asText()).isEqualTo("Diagnostico original");
        assertThat(catalogoAntes.path("valorUnitario").decimalValue()).isEqualByComparingTo("40.00");

        jdbc.update("update servicos set nome='Diagnostico atualizado', preco_base=99.00 where id=? and empresa_id=?",
                servicoId, oficina.empresaId());
        assertThat(jdbc.queryForObject("select descricao from itens_proposta_orcamento where id=?", String.class, itemId))
                .isEqualTo("Diagnostico original");
        assertThat(jdbc.queryForObject("select valor_unitario from itens_proposta_orcamento where id=?", BigDecimal.class, itemId))
                .isEqualByComparingTo("40.00");
        assertThat(jdbc.queryForObject("select snapshot_sha256 from propostas_orcamento_revisoes where id=?",
                String.class, revisaoId).trim()).isEqualTo(hashAntes);
        assertThat(jdbc.queryForObject("select snapshot::text from propostas_orcamento_revisoes where id=?",
                String.class, revisaoId)).isEqualTo(snapshotAntes);
        mvc.perform(get("/v1/portal/orcamentos/{id}", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens[1].descricao").value("Diagnostico original"))
                .andExpect(jsonPath("$.itens[1].valorUnitario").value(40.00))
                .andExpect(jsonPath("$.itens[1].valorTotal").value(80.00));
    }

    private Map<String, Object> itemRequest(String quantidade, String valorUnitario,
                                             String descontoPercentual, String descontoValor) {
        return Map.of("tipoItem", "SERVICO", "descricao", "Validação de precisão",
                "quantidade", new BigDecimal(quantidade), "valorUnitario", new BigDecimal(valorUnitario),
                "descontoPercentual", new BigDecimal(descontoPercentual),
                "descontoValor", new BigDecimal(descontoValor), "temporario", true);
    }

    @Test
    @Timeout(value = 45, unit = TimeUnit.SECONDS)
    void decisoesPortalConcorrentesGeramUmaDecisaoPersistida() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ORCCONC");
        long veiculo = criarVeiculo(oficina, "ORC5C55", "Marca Concorrencia", "Modelo Concorrencia");
        long propostaId = criarOrcamento(oficina, veiculo, "Decisões simultâneas", true);
        long itemId = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?",
                Long.class, propostaId);
        var decisao = Map.of("numeroRevisao", 1,
                "itens", List.of(Map.of("itemId", itemId, "decisao", "APROVAR")));
        HttpRequest primeira = requestPostJson("/v1/portal/orcamentos/" + propostaId + "/decisao", Map.of(
                "Authorization", "Bearer " + oficina.credencial(),
                "X-Portal-Vinculo", oficina.vinculoId(), "Idempotency-Key", "concurrent-portal-a-001"), decisao);
        HttpRequest segunda = requestPostJson("/v1/portal/orcamentos/" + propostaId + "/decisao", Map.of(
                "Authorization", "Bearer " + oficina.credencial(),
                "X-Portal-Vinculo", oficina.vinculoId(), "Idempotency-Key", "concurrent-portal-b-001"), decisao);

        List<HttpResponse<String>> respostas = postarEmParalelo(primeira, segunda);
        assertThat(respostas.stream().map(HttpResponse::statusCode).toList())
                .containsExactlyInAnyOrder(200, 409);
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                Integer.class, propostaId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where revisao_id=(select id from propostas_orcamento_revisoes where proposta_id=? and numero_revisao=1)",
                Integer.class, propostaId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id=?", String.class, propostaId))
                .isEqualTo("APROVADO");
        String recibo = respostas.stream().filter(r -> r.statusCode() == 200).findFirst()
                .map(r -> {
                    try { return json.readTree(r.body()).path("recibo").asText(); }
                    catch (Exception e) { throw new IllegalStateException(e); }
                }).orElseThrow();
        assertThat(jdbc.queryForObject("select recibo::text from propostas_orcamento_decisoes_portal where proposta_id=?",
                String.class, propostaId)).isEqualTo(recibo);
    }

    @Test
    @Timeout(value = 45, unit = TimeUnit.SECONDS)
    void corridaEntrePortalELegadoPersisteUmaUnicaDecisaoEficaz() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ORCMIX");
        long veiculo = criarVeiculo(oficina, "ORM4M44", "Marca Canais", "Modelo Canais");
        long propostaId = criarOrcamento(oficina, veiculo, "Canais concorrentes", false);
        long itemId = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?",
                Long.class, propostaId);
        String tokenLegado = publicarOrcamento(oficina, propostaId);
        assertThat(tokenLegado).isNotBlank();
        var decisaoPortal = Map.of("numeroRevisao", 1,
                "itens", List.of(Map.of("itemId", itemId, "decisao", "APROVAR")));
        var decisaoLegada = Map.of("nome", "Cliente Corrida", "documento", "529.982.247-25",
                "itens", List.of(Map.of("itemId", itemId, "aprovado", true)));
        HttpRequest portal = requestPostJson("/v1/portal/orcamentos/" + propostaId + "/decisao", Map.of(
                "Authorization", "Bearer " + oficina.credencial(), "X-Portal-Vinculo", oficina.vinculoId(),
                "Idempotency-Key", "portal-legacy-race-001"), decisaoPortal);
        HttpRequest legado = requestPostJson("/v1/propostas-orcamento/publico/" + tokenLegado + "/resposta",
                Map.of(), decisaoLegada);
        List<HttpResponse<String>> respostas = postarEmParalelo(portal, legado);
        List<Integer> status = respostas.stream().map(HttpResponse::statusCode).toList();
        assertThat(status.stream().filter(code -> code == 200).count()).isEqualTo(1);
        assertThat(status.stream().filter(code -> code >= 400).count()).isEqualTo(1);
        assertThat(status.stream().filter(code -> code >= 400).findFirst().orElseThrow()).isIn(400, 409);
        int decisoesPortal = jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                Integer.class, propostaId);
        int respostasLegadas = jdbc.queryForObject("select count(*) from propostas_orcamento_respostas_publicas where proposta_id=?",
                Integer.class, propostaId);
        assertThat(decisoesPortal + respostasLegadas).isEqualTo(1);
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id=?", String.class, propostaId))
                .isEqualTo("APROVADO");
        assertThat(jdbc.queryForObject("select resposta_cliente from itens_proposta_orcamento where id=?",
                String.class, itemId)).isEqualTo("APROVADO");
        mvc.perform(get("/v1/portal/orcamentos/{id}", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orcamento.status").value("APROVADO"))
                .andExpect(jsonPath("$.itens[0].resposta").value("APROVADO"));
    }

    @Test
    void tokenDoLinkPublicoNaoApareceNosLogsDoInterceptor() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ORCLOG");
        long veiculo = criarVeiculo(oficina, "ORL9L99", "Marca Logs", "Modelo Logs");
        long propostaId = criarOrcamento(oficina, veiculo, "Token não deve aparecer no log", false);
        long itemId = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?",
                Long.class, propostaId);
        String token = publicarOrcamento(oficina, propostaId);

        Logger logger = (Logger) LoggerFactory.getLogger(com.neritech.saas.common.tenancy.TenantInterceptor.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        try {
            mvc.perform(get("/v1/propostas-orcamento/publico/{token}", token))
                    .andExpect(status().isOk());
            mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of("nome", "Cliente Log", "documento", "529.982.247-25",
                                    "itens", List.of(Map.of("itemId", itemId, "aprovado", true))))))
                    .andExpect(status().isOk());
        } finally {
            logger.detachAppender(appender);
            appender.stop();
        }
        List<String> mensagens = appender.list.stream().map(ILoggingEvent::getFormattedMessage).toList();
        assertThat(mensagens).isNotEmpty().allSatisfy(mensagem -> assertThat(mensagem).doesNotContain(token));
        assertThat(mensagens).anyMatch(mensagem ->
                mensagem.contains("/v1/propostas-orcamento/publico/[redacted]/resposta"));
    }

    private HttpRequest requestPutJson(String path, String token, long empresaId, Object body) throws Exception {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + serverPort + path))
                .timeout(Duration.ofSeconds(20))
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-Id", Long.toString(empresaId))
                .header("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                .PUT(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
                .build();
    }

    private HttpRequest requestPostJson(String path, Map<String, String> headers, Object body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + serverPort + path))
                .timeout(Duration.ofSeconds(20)).header("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        headers.forEach(request::header);
        return request.build();
    }

    private List<HttpResponse<String>> postarEmParalelo(HttpRequest primeira, HttpRequest segunda) throws Exception {
        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        var prontos = new CountDownLatch(2);
        var iniciar = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var future1 = executor.submit(() -> {
                prontos.countDown();
                if (!iniciar.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Barreira concorrente expirou.");
                return client.send(primeira, HttpResponse.BodyHandlers.ofString());
            });
            var future2 = executor.submit(() -> {
                prontos.countDown();
                if (!iniciar.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Barreira concorrente expirou.");
                return client.send(segunda, HttpResponse.BodyHandlers.ofString());
            });
            if (!prontos.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Requisições não ficaram prontas.");
            iniciar.countDown();
            return List.of(future1.get(30, TimeUnit.SECONDS), future2.get(30, TimeUnit.SECONDS));
        }
    }

    @Test
    void decisaoPortalFicaVinculadaARevisaoAutoriaEChaveIdempotente() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ODC");
        long veiculo = criarVeiculo(oficina, "ODC3C33", "Marca Decisão", "Modelo Decisão");
        long propostaId = criarOrcamento(oficina, veiculo, "Troca de pastilhas", true);
        long itemId = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?", Long.class, propostaId);
        long revisaoId = jdbc.queryForObject("""
                select id from propostas_orcamento_revisoes where proposta_id=? and numero_revisao=1
                """, Long.class, propostaId);
        String hashAntes = jdbc.queryForObject("select snapshot_sha256 from propostas_orcamento_revisoes where id=?",
                String.class, revisaoId).trim();
        assertThat(hashAntes).matches("[0-9a-f]{64}");

        var decisao = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", itemId, "decisao", "APROVAR")));
        var revisaoDesatualizada = Map.of("numeroRevisao", 2,
                "itens", java.util.List.of(Map.of("itemId", itemId, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-stale-0001")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(revisaoDesatualizada)))
                .andExpect(status().isConflict());
        var primeira = mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-decision-0001")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(decisao)))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.resultado").value("APROVADO"))
                .andExpect(jsonPath("$.numeroRevisao").value(1))
                .andExpect(jsonPath("$.autorNome").value("Cliente ODC"))
                .andExpect(jsonPath("$.autorEmail").value(oficina.email()))
                .andExpect(jsonPath("$.repetida").value(false)).andReturn();
        String recibo = json.readTree(primeira.getResponse().getContentAsString()).path("recibo").asText();

        mvc.perform(get("/v1/portal/orcamentos/recibos/{recibo}", recibo)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.recibo").value(recibo))
                .andExpect(jsonPath("$.numero").value(org.hamcrest.Matchers.notNullValue()))
                .andExpect(jsonPath("$.numeroRevisao").value(1))
                .andExpect(jsonPath("$.resultado").value("APROVADO"))
                .andExpect(jsonPath("$.autorNome").value("Cliente ODC"))
                .andExpect(jsonPath("$.autorEmail").value(oficina.email()))
                .andExpect(jsonPath("$.itens[0].descricao").value("Serviço sintético do Portal"))
                .andExpect(jsonPath("$.itens[0].decisao").value("APROVADO"))
                .andExpect(jsonPath("$.snapshotSha256").value(org.hamcrest.Matchers.matchesPattern("[0-9a-f]{64}")))
                .andExpect(jsonPath("$.payloadSha256").value(org.hamcrest.Matchers.matchesPattern("[0-9a-f]{64}")));
        var comprovantePdf = mvc.perform(get("/v1/portal/orcamentos/recibos/{recibo}/pdf", recibo)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff")).andReturn();
        byte[] pdfBytes = comprovantePdf.getResponse().getContentAsByteArray();
        assertThat(new String(pdfBytes, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");
        assertThat(pdfBytes.length).isGreaterThan(1000);
        PdfReader leitorPdf = new PdfReader(pdfBytes);
        String textoPdf;
        try {
            textoPdf = new PdfTextExtractor(leitorPdf).getTextFromPage(1);
        } finally {
            leitorPdf.close();
        }
        assertThat(textoPdf).contains("Comprovante de decisão", "Orçamento", "Serviço sintético do Portal",
                "APROVADO", "HASH DO SNAPSHOT PUBLICADO", "Hash da decisão", recibo);
        PortalLinkAtivo outraOficina = criarVinculoAtivo("OUTRO-RECIBO");
        mvc.perform(get("/v1/portal/orcamentos/recibos/{recibo}", recibo)
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/orcamentos/recibos/{recibo}/pdf", recibo)
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()))
                .andExpect(status().isNotFound());

        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-decision-0001")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(decisao)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.recibo").value(recibo))
                .andExpect(jsonPath("$.repetida").value(true));
        var payloadDivergente = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", itemId, "decisao", "RECUSAR", "motivoRecusa", "Divergente")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-decision-0001")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(payloadDivergente)))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where revisao_id=?",
                Integer.class, revisaoId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select resposta_cliente from itens_proposta_orcamento where id=?",
                String.class, itemId)).isEqualTo("APROVADO");
        assertThat(jdbc.queryForObject("select documento_cliente from propostas_orcamento where id=?",
                String.class, propostaId)).isNull();
        assertThat(jdbc.queryForObject("select ip_resposta from propostas_orcamento where id=?",
                String.class, propostaId)).isNull();
        assertThat(jdbc.queryForObject("select snapshot_sha256 from propostas_orcamento_revisoes where id=?",
                String.class, revisaoId).trim()).isEqualTo(hashAntes);
        assertThatThrownBy(() -> jdbc.update("UPDATE public.propostas_orcamento_revisoes SET snapshot = snapshot || '{\"total\":0}'::jsonb WHERE id=?",
                revisaoId)).isInstanceOf(org.springframework.dao.DataAccessException.class);
        var autoria = jdbc.queryForMap("select conta_portal_id, vinculo_id, sessao_portal_id from propostas_orcamento_decisoes_portal where revisao_id=?",
                revisaoId);
        assertThat(((Number) autoria.get("vinculo_id")).longValue()).isEqualTo(Long.parseLong(oficina.vinculoId()));
        assertThat(((Number) autoria.get("conta_portal_id")).longValue()).isEqualTo(jdbc.queryForObject(
                "select id from contas_portal where email_normalizado=?", Long.class, oficina.email()));
        assertThat(((Number) autoria.get("sessao_portal_id")).longValue()).isPositive();
        mvc.perform(get("/v1/portal/orcamentos/{id}", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.orcamento.numeroRevisao").value(1))
                .andExpect(jsonPath("$.orcamento.status").value("APROVADO"))
                .andExpect(jsonPath("$.itens[0].resposta").value("APROVADO"));
    }

    @Test
    void decisaoParcialExigeListaCompletaERespeitaDependenciaDePeca() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ODP");
        long veiculo = criarVeiculo(oficina, "ODP4D44", "Marca Parcial", "Modelo Parcial");
        long propostaId = criarOrcamentoComServicoEPeca(oficina, veiculo);
        var itens = jdbc.queryForList("select id from itens_proposta_orcamento where proposta_id=? order by ordem", Long.class, propostaId);
        long servicoId = itens.get(0);
        long pecaId = itens.get(1);

        var incompleta = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", servicoId, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-incomplete-01")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(incompleta)))
                .andExpect(status().isBadRequest());
        var invalida = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", servicoId, "decisao", "IGNORAR"),
                        Map.of("itemId", pecaId, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-invalid-01")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(invalida)))
                .andExpect(status().isUnprocessableEntity());
        var duplicada = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", servicoId, "decisao", "APROVAR"),
                        Map.of("itemId", servicoId, "decisao", "RECUSAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-duplicate-01")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(duplicada)))
                .andExpect(status().isBadRequest());
        var pecaSemServico = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", servicoId, "decisao", "RECUSAR"),
                        Map.of("itemId", pecaId, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-parent-01")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(pecaSemServico)))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                Integer.class, propostaId)).isZero();
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id=?", String.class, propostaId))
                .isEqualTo("ENVIADO");

        var parcial = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", servicoId, "decisao", "APROVAR"),
                        Map.of("itemId", pecaId, "decisao", "RECUSAR", "motivoRecusa", "Cliente fará em outra ocasião")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-partial-01")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(parcial)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultado").value("PARCIALMENTE_APROVADO"));
        assertThat(jdbc.queryForObject("select resposta_cliente from itens_proposta_orcamento where id=?",
                String.class, servicoId)).isEqualTo("APROVADO");
        assertThat(jdbc.queryForObject("select resposta_cliente from itens_proposta_orcamento where id=?",
                String.class, pecaId)).isEqualTo("REJEITADO");
        assertThat(jdbc.queryForObject("select motivo_rejeicao from itens_proposta_orcamento where id=?",
                String.class, pecaId)).isEqualTo("Cliente fará em outra ocasião");
    }

    @Test
    void recusaIntegralNaoAutorizaNemConverteProposta() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("ODR");
        long veiculo = criarVeiculo(oficina, "ODR5E55", "Marca Recusa", "Modelo Recusa");
        long propostaId = criarOrcamento(oficina, veiculo, "Manutenção não autorizada", true);
        long itemId = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?", Long.class, propostaId);
        var recusa = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", itemId, "decisao", "RECUSAR", "motivoRecusa", "Não autorizo")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-decline-0001")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(recusa)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.resultado").value("REJEITADO"));
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id=?", String.class, propostaId))
                .isEqualTo("REJEITADO");
        assertThat(jdbc.queryForObject("select ordem_servico_id from propostas_orcamento where id=?", Long.class,
                propostaId)).isNull();
    }

    @Test
    void revisaoSubstitutaPreservaVersaoAnteriorEExigeNovaAutorizacao() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("REV");
        long veiculo = criarVeiculo(oficina, "REV6F66", "Marca Revisão", "Modelo Revisão");
        long propostaId = criarOrcamento(oficina, veiculo, "Serviço da revisão 1", false);
        long itemAntigo = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?", Long.class, propostaId);
        String tokenRevisao1 = json.readTree(mvc.perform(post("/v1/propostas-orcamento/{id}/enviar", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data").path("token").asText();
        long revisao1 = jdbc.queryForObject("select id from propostas_orcamento_revisoes where proposta_id=? and numero_revisao=1",
                Long.class, propostaId);
        String hashSnapshot1 = jdbc.queryForObject("select snapshot_sha256 from propostas_orcamento_revisoes where id=?",
                String.class, revisao1).trim();

        var aprovacao1 = Map.of("numeroRevisao", 1,
                "itens", java.util.List.of(Map.of("itemId", itemAntigo, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "revision-one-approve")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(aprovacao1)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.numeroRevisao").value(1));

        mvc.perform(post("/v1/propostas-orcamento/{id}/revisar", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("EM_REVISAO"))
                .andExpect(jsonPath("$.data.numeroRevisao").value(1));
        mvc.perform(get("/v1/propostas-orcamento/publico/{token}", tokenRevisao1))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/orcamentos/{id}", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.orcamento.status").value("EM_REVISAO"))
                .andExpect(jsonPath("$.orcamento.numeroRevisao").value(1))
                .andExpect(jsonPath("$.itens[0].resposta").value("APROVADO"));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "revision-old-answer")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(aprovacao1)))
                .andExpect(status().isConflict());

        mvc.perform(delete("/v1/propostas-orcamento/{id}/itens/{itemId}", propostaId, itemAntigo)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        mvc.perform(post("/v1/propostas-orcamento/{id}/itens", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("tipoItem", "SERVICO", "descricao", "Serviço alterado da revisão 2",
                                "quantidade", 1, "valorUnitario", 320, "descontoPercentual", 0,
                                "descontoValor", 0, "temporario", true, "tempoPrevistoMinutos", 45))))
                .andExpect(status().isCreated());
        long itemNovo = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?", Long.class, propostaId);
        String tokenRevisao2 = json.readTree(mvc.perform(post("/v1/propostas-orcamento/{id}/enviar", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data").path("token").asText();
        assertThat(tokenRevisao2).isNotEqualTo(tokenRevisao1);
        long revisao2 = jdbc.queryForObject("select id from propostas_orcamento_revisoes where proposta_id=? and numero_revisao=2",
                Long.class, propostaId);
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_revisoes where proposta_id=?",
                Integer.class, propostaId)).isEqualTo(2);
        assertThat(jdbc.queryForObject("select snapshot_sha256 from propostas_orcamento_revisoes where id=?",
                String.class, revisao1).trim()).isEqualTo(hashSnapshot1);
        assertThat(jdbc.queryForObject("select snapshot->'itens'->0->>'descricao' from propostas_orcamento_revisoes where id=?",
                String.class, revisao1)).isEqualTo("Serviço sintético do Portal");
        assertThat(jdbc.queryForObject("select snapshot->'itens'->0->>'descricao' from propostas_orcamento_revisoes where id=?",
                String.class, revisao2)).isEqualTo("Serviço alterado da revisão 2");

        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "revision-one-late")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(aprovacao1)))
                .andExpect(status().isConflict());
        var itemDaRevisaoAnterior = Map.of("numeroRevisao", 2,
                "itens", java.util.List.of(Map.of("itemId", itemAntigo, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "revision-two-old-item")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(itemDaRevisaoAnterior)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/v1/portal/orcamentos/{id}", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.orcamento.numeroRevisao").value(2))
                .andExpect(jsonPath("$.orcamento.status").value("AGUARDANDO"))
                .andExpect(jsonPath("$.itens[0].id").value(Long.toString(itemNovo)))
                .andExpect(jsonPath("$.itens[0].descricao").value("Serviço alterado da revisão 2"))
                .andExpect(jsonPath("$.itens[0].resposta").value("PENDENTE"));
        var aprovacao2 = Map.of("numeroRevisao", 2,
                "itens", java.util.List.of(Map.of("itemId", itemNovo, "decisao", "APROVAR")));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "revision-two-approve")
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(aprovacao2)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.numeroRevisao").value(2));
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                Integer.class, propostaId)).isEqualTo(2);
    }

    @Test
    void respostaPublicaPermaneceVinculadaAoSnapshotEVisivelNoPortal() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("LEGACY");
        long veiculo = criarVeiculo(oficina, "LEG7G77", "Marca Legada", "Modelo Legado");
        long propostaId = criarOrcamento(oficina, veiculo, "Recusa pelo link público", false);
        long itemId = jdbc.queryForObject("select id from itens_proposta_orcamento where proposta_id=?", Long.class, propostaId);
        String segredo = json.readTree(mvc.perform(post("/v1/propostas-orcamento/{id}/enviar", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString())
                .path("data").path("token").asText();
        var resposta = Map.of("nome", "Cliente LEGACY", "documento", "529.982.247-25",
                "itens", java.util.List.of(Map.of("itemId", itemId, "aprovado", false, "motivo", "Vou aguardar")));
        mvc.perform(post("/v1/propostas-orcamento/publico/{token}/resposta", segredo)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(resposta)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("REJEITADO"));

        assertThat(jdbc.queryForObject("select resultado from propostas_orcamento_respostas_publicas where proposta_id=?",
                String.class, propostaId)).isEqualTo("REJEITADO");
        assertThat(jdbc.queryForObject("select autor_documento from propostas_orcamento_respostas_publicas where proposta_id=?",
                String.class, propostaId)).isEqualTo("52998224725");
        mvc.perform(get("/v1/portal/orcamentos/{id}", propostaId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.orcamento.status").value("RECUSADO"))
                .andExpect(jsonPath("$.itens[0].resposta").value("REJEITADO"))
                .andExpect(jsonPath("$.itens[0].motivoRecusa").value("Vou aguardar"));
    }

    @Test
    void diagnosticoSoFicaVisivelAposPublicacaoExplicitaEComProjecaoMinima() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("DIAG-PUBLICADO");
        long veiculoId = criarVeiculo(oficina, "DGP1234", "Marca QA", "Modelo QA");
        long ordemId = jdbc.queryForObject("""
                insert into public.ordens_servico
                    (empresa_id, numero_os, cliente_id, veiculo_id, tipo_os, valor_total, observacoes_internas,
                     custo_total_real, margem_lucro_realizada)
                values (?, ?, ?, ?, 'DIAGNOSTICO', 0, 'NOTA INTERNA NÃO EXPOR', 193.25, 48.5)
                returning id
                """, Long.class, oficina.empresaId(), "DGP-" + oficina.empresaId(), oficina.clienteId(), veiculoId);
        long diagnosticoId = jdbc.queryForObject("""
                insert into public.diagnosticos
                    (empresa_id, cliente_id, veiculo_id, ordem_servico_id, data_entrada, data_diagnostico,
                     sistema_veiculo, componente_especifico, problema_identificado, causa_provavel,
                     solucao_recomendada, urgencia, impacto_seguranca, impacto_dirigibilidade, custo_estimado,
                     ferramentas_necessarias, pecas_necessarias, evidencias_encontradas, testes_realizados,
                     codigo_erro, fotos_diagnostico, videos_diagnostico, observacoes)
                values (?, ?, ?, ?, current_timestamp, current_timestamp,
                        'MOTOR', 'Sistema de ignição', 'Falha de ignição identificada',
                        'CAUSA PRIVADA: desgaste interno', 'Verificar e substituir a vela defeituosa',
                        'ALTA', true, false, 419.90, 'SEGREDO FERRAMENTAS', jsonb_build_array(jsonb_build_object('descricao','SEGREDO PEÇA')),
                        'SEGREDO EVIDÊNCIA INTERNA', 'SEGREDO TESTE INTERNO', 'P0420', '[]'::jsonb,
                        '[]'::jsonb, 'OBSERVAÇÃO INTERNA CONFIDENCIAL')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, ordemId);
        long diagnosticoSemOSId = jdbc.queryForObject("""
                insert into public.diagnosticos (empresa_id, cliente_id, veiculo_id, data_entrada, problema_identificado)
                values (?, ?, ?, current_timestamp, 'Diagnóstico não associado a atendimento') returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId);

        mvc.perform(put("/v1/diagnosticos/{id}/portal-publicacao", diagnosticoSemOSId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":true}"))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select portal_publicado from public.diagnosticos where id=?", Boolean.class,
                diagnosticoSemOSId)).isFalse();

        mvc.perform(get("/v1/portal/servicos/diagnosticos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));

        mvc.perform(get("/v1/portal/servicos/veiculos/{id}/diagnosticos", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));

        mvc.perform(get("/v1/portal/servicos/veiculos/{id}/diagnosticos", veiculoId)
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());

        String leitor = login(oficina.empresaId(), "leitor-publicacao-" + oficina.empresaId() + "@example.invalid", "LEITOR");
        mvc.perform(put("/v1/diagnosticos/{id}/portal-publicacao", diagnosticoId)
                        .header("Authorization", "Bearer " + leitor)
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":true}"))
                .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("select portal_publicado from public.diagnosticos where id=?", Boolean.class,
                diagnosticoId)).isFalse();

        mvc.perform(put("/v1/diagnosticos/{id}/portal-publicacao", diagnosticoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.portalPublicado").value(true));

        var resposta = mvc.perform(get("/v1/portal/servicos/veiculos/{id}/diagnosticos", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$[0].ordemServico").value("DGP-" + oficina.empresaId()))
                .andExpect(jsonPath("$[0].problema").value("Falha de ignição identificada"))
                .andExpect(jsonPath("$[0].orientacao").value("Verificar e substituir a vela defeituosa"))
                .andExpect(jsonPath("$[0].impactoSeguranca").value(true))
                .andExpect(jsonPath("$[0].causaProvavel").doesNotExist())
                .andExpect(jsonPath("$[0].custoEstimado").doesNotExist())
                .andExpect(jsonPath("$[0].ferramentasNecessarias").doesNotExist())
                .andExpect(jsonPath("$[0].pecasNecessarias").doesNotExist())
                .andExpect(jsonPath("$[0].evidenciasEncontradas").doesNotExist())
                .andExpect(jsonPath("$[0].testesRealizados").doesNotExist())
                .andExpect(jsonPath("$[0].codigoErro").doesNotExist())
                .andExpect(jsonPath("$[0].fotosDiagnostico").doesNotExist())
                .andExpect(jsonPath("$[0].videosDiagnostico").doesNotExist())
                .andExpect(jsonPath("$[0].observacoes").doesNotExist())
                .andReturn();
        String conteudoPortal = resposta.getResponse().getContentAsString();
        assertThat(conteudoPortal).doesNotContain("NOTA INTERNA", "CAUSA PRIVADA", "SEGREDO", "CONFIDENCIAL", "P0420", "419.90");
        assertThat(jdbc.queryForObject("select count(*) from public.diagnosticos_portal_auditoria where diagnostico_id=? and acao='PUBLICADO'",
                Integer.class, diagnosticoId)).isEqualTo(1);

        mvc.perform(put("/v1/diagnosticos/{id}", diagnosticoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("veiculoId", veiculoId,
                                "problemaIdentificado", "Diagnóstico alterado após revisão técnica"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.portalPublicado").value(false));
        mvc.perform(get("/v1/portal/servicos/diagnosticos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));
        assertThat(jdbc.queryForObject("select count(*) from public.diagnosticos_portal_auditoria where diagnostico_id=? and acao='REVOGADO_POR_EDICAO'",
                Integer.class, diagnosticoId)).isEqualTo(1);

        mvc.perform(put("/v1/diagnosticos/{id}/portal-publicacao", diagnosticoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.portalPublicado").value(true));

        mvc.perform(put("/v1/diagnosticos/{id}/portal-publicacao", diagnosticoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.portalPublicado").value(false));
        mvc.perform(get("/v1/portal/servicos/diagnosticos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));
        assertThat(jdbc.queryForObject("select count(*) from public.diagnosticos_portal_auditoria where diagnostico_id=?",
                Integer.class, diagnosticoId)).isEqualTo(4);

        long outroVeiculo = criarVeiculo(criarVinculoAtivo("DIAG-OUTRO"), "DGP9999", "Marca B", "Modelo B");
        mvc.perform(get("/v1/portal/servicos/veiculos/{id}/diagnosticos", outroVeiculo)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isNotFound());
    }

    @Test
    void ultimoServicoExigeVinculoAtivoEIsolaClienteEmpresa() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PORTAL-ULTIMO-A");
        long veiculoAntigo = criarVeiculo(oficina, "ULT1001", "Marca antiga", "Modelo antigo");
        long veiculoMaisRecente = criarVeiculo(oficina, "ULT2002", "Marca recente", "Modelo recente");
        long status = criarStatusOs(oficina.empresaId(), "ENTREGUE");

        mvc.perform(get("/v1/portal/servicos/ultimo")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(content().string(""));

        long servicoAntigo = criarOsComStatus(oficina, veiculoAntigo,
                "ULT-ANTIGO-" + oficina.empresaId(), status);
        long ultimoServico = criarOsComStatus(oficina, veiculoMaisRecente,
                "ULT-RECENTE-" + oficina.empresaId(), status);
        long orcamento = criarOsComStatus(oficina, veiculoMaisRecente,
                "ULT-ORCAMENTO-" + oficina.empresaId(), status);
        long vendaProduto = criarOsComStatus(oficina, veiculoMaisRecente,
                "ULT-VENDA-" + oficina.empresaId(), status);
        jdbc.update("update public.ordens_servico set data_entrega=? where empresa_id=? and id=?",
                java.sql.Timestamp.valueOf(LocalDateTime.of(2025, 5, 10, 10, 0)), oficina.empresaId(), servicoAntigo);
        jdbc.update("update public.ordens_servico set data_entrega=? where empresa_id=? and id=?",
                java.sql.Timestamp.valueOf(LocalDateTime.of(2025, 8, 11, 16, 30)), oficina.empresaId(), ultimoServico);
        jdbc.update("update public.ordens_servico set tipo_os='ORCAMENTO', data_entrega=? where empresa_id=? and id=?",
                java.sql.Timestamp.valueOf(LocalDateTime.of(2026, 1, 12, 12, 0)), oficina.empresaId(), orcamento);
        jdbc.update("update public.ordens_servico set tipo_os='VENDA_PRODUTO', data_entrega=? where empresa_id=? and id=?",
                java.sql.Timestamp.valueOf(LocalDateTime.of(2026, 2, 12, 12, 0)), oficina.empresaId(), vendaProduto);

        PortalLinkAtivo outraOficina = criarVinculoAtivo("PORTAL-ULTIMO-B");
        long veiculoOutraOficina = criarVeiculo(outraOficina, "ULT3003", "Marca alheia", "Modelo alheio");
        long statusOutraOficina = criarStatusOs(outraOficina.empresaId(), "ENTREGUE");
        long servicoOutraOficina = criarOsComStatus(outraOficina, veiculoOutraOficina,
                "ULT-OUTRA-" + outraOficina.empresaId(), statusOutraOficina);
        jdbc.update("update public.ordens_servico set data_entrega=? where empresa_id=? and id=?",
                java.sql.Timestamp.valueOf(LocalDateTime.of(2027, 3, 13, 12, 0)),
                outraOficina.empresaId(), servicoOutraOficina);

        String payload = mvc.perform(get("/v1/portal/servicos/ultimo")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.placa").value("ULT2002"))
                .andExpect(jsonPath("$.veiculo").value("Marca recente Modelo recente"))
                .andExpect(jsonPath("$.realizadoEm").value("2025-08-11T16:30:00"))
                .andExpect(jsonPath("$.ordemServico").doesNotExist())
                .andExpect(jsonPath("$.numero_os").doesNotExist())
                .andExpect(jsonPath("$.observacoesInternas").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        assertThat(payload).doesNotContain("ULT-RECENTE-", "NOTA INTERNA", "ULT1001", "ULT3003");

        mvc.perform(get("/v1/portal/servicos/ultimo")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/servicos/ultimo")
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void etapaDeEsperaSoEExibidaQuandoHaRegistroAtivoDeAprovacaoOuPeca() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT06-ESPERA");
        long veiculoId = criarVeiculo(oficina, "PAT6006", "Marca Espera", "Modelo Espera");
        long aguardandoAprovacao = criarStatusOs(oficina.empresaId(), "AGUARDANDO_APROVACAO");
        long aguardandoPecas = criarStatusOs(oficina.empresaId(), "AGUARDANDO_PECAS");
        long statusCustomizado = criarStatusOs(oficina.empresaId(), "EM_REVISAO_INTERNA");

        long osAprovacao = criarOsComStatus(oficina, veiculoId, "PAT6-A-" + oficina.empresaId(), aguardandoAprovacao);
        long propostaPendente = criarOrcamento(oficina, veiculoId, "Proposta pendente para CT-PAT-006", false);
        jdbc.update("update public.propostas_orcamento set ordem_servico_id=? where id=? and empresa_id=?",
                osAprovacao, propostaPendente, oficina.empresaId());
        publicarOrcamento(oficina, propostaPendente);

        long osSemRegistro = criarOsComStatus(oficina, veiculoId, "PAT6-N-" + oficina.empresaId(), aguardandoAprovacao);
        long osAprovacaoExpirada = criarOsComStatus(oficina, veiculoId, "PAT6-X-" + oficina.empresaId(), aguardandoAprovacao);
        registrarAprovacaoPendente(osAprovacaoExpirada, "Aprovação expirada", "CLIENTE QA", true);
        long osPecas = criarOsComStatus(oficina, veiculoId, "PAT6-P-" + oficina.empresaId(), aguardandoPecas);
        jdbc.update("""
                insert into public.itens_os_produtos
                    (empresa_id,ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,valor_final,
                     quantidade_reservada,quantidade_utilizada,aprovado_cliente,data_aprovacao_cliente)
                values (?,?,?,1,45,45,45,0,0,true,current_timestamp)
                """, oficina.empresaId(), osPecas, "Pastilha sintética aguardando reposição");
        long osPecasSemItem = criarOsComStatus(oficina, veiculoId, "PAT6-E-" + oficina.empresaId(), aguardandoPecas);
        long osStatusNaoMapeado = criarOsComStatus(oficina, veiculoId, "PAT6-C-" + oficina.empresaId(), statusCustomizado);
        registrarAprovacaoPendente(osStatusNaoMapeado, "Aprovação sem etapa pública mapeada", "CLIENTE QA", false);

        PortalLinkAtivo outraOficina = criarVinculoAtivo("PAT06-OUTRA");
        long outroVeiculo = criarVeiculo(outraOficina, "PAT6999", "Marca Outra", "Modelo Outra");
        long statusOutra = criarStatusOs(outraOficina.empresaId(), "AGUARDANDO_APROVACAO");
        long osOutraOficina = criarOsComStatus(outraOficina, outroVeiculo,
                "PAT6-O-" + outraOficina.empresaId(), statusOutra);
        registrarAprovacaoPendente(osOutraOficina, "Aprovação de outro cliente", "CLIENTE OUTRO", false);

        var resposta = mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(2)))
                .andExpect(jsonPath("$[*].etapa", org.hamcrest.Matchers.containsInAnyOrder(
                        "AGUARDANDO_APROVACAO", "AGUARDANDO_PECAS")))
                .andExpect(jsonPath("$[*].ordemServico", org.hamcrest.Matchers.containsInAnyOrder(
                        "PAT6-A-" + oficina.empresaId(), "PAT6-P-" + oficina.empresaId())))
                .andReturn();
        String payload = resposta.getResponse().getContentAsString();
        assertThat(payload).doesNotContain("PAT6-N-", "PAT6-X-", "PAT6-E-", "PAT6-C-", "PAT6-O-",
                "Aprovação expirada", "outro cliente", "ordemServicoId", "statusNome");
        assertThat(jdbc.queryForObject("select status_id from public.ordens_servico where id=?", Long.class,
                osSemRegistro)).isEqualTo(aguardandoAprovacao);
        assertThat(jdbc.queryForObject("select count(*) from public.aprovacoes_cliente where ordem_servico_id=? and status='PENDENTE'",
                Integer.class, osAprovacaoExpirada)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select aprovado_cliente from public.itens_os_produtos where ordem_servico_id=?",
                Boolean.class, osPecas)).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from public.itens_os_produtos where ordem_servico_id=?",
                Integer.class, osPecasSemItem)).isZero();

        mvc.perform(get("/v1/portal/servicos/andamentos").header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void execucaoSoEExibidaComServicoAprovadoEApontamentoPersistido() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT07-EXECUCAO");
        long veiculoId = criarVeiculo(oficina, "PAT7007", "Marca Execução", "Modelo Execução");
        long statusEmExecucao = criarStatusOs(oficina.empresaId(), "EM_EXECUCAO");

        long osExecucaoReal = criarOsComStatus(oficina, veiculoId,
                "PAT7-R-" + oficina.empresaId(), statusEmExecucao);
        long itemExecucaoReal = criarItemServicoEmExecucao(oficina.empresaId(), osExecucaoReal, true);
        jdbc.update("""
                insert into public.tempos_execucao
                    (empresa_id, ordem_servico_id, item_os_servico_id, tipo_tempo, data_inicio,
                     estado, segundos_ativos, trecho_inicio)
                values (?, ?, ?, 'EXECUCAO', current_timestamp - interval '12 minutes',
                        'EM_EXECUCAO', 720, current_timestamp)
                """, oficina.empresaId(), osExecucaoReal, itemExecucaoReal);

        long osSemApontamento = criarOsComStatus(oficina, veiculoId,
                "PAT7-S-" + oficina.empresaId(), statusEmExecucao);
        long itemSemApontamento = criarItemServicoEmExecucao(oficina.empresaId(), osSemApontamento, true);
        criarItemServicoEmExecucao(oficina.empresaId(), osSemApontamento, false);

        long osConcluida = criarOsComStatus(oficina, veiculoId,
                "PAT7-F-" + oficina.empresaId(), statusEmExecucao);
        long itemConcluido = criarItemServicoEmExecucao(oficina.empresaId(), osConcluida, true);
        jdbc.update("""
                insert into public.tempos_execucao
                    (empresa_id, ordem_servico_id, item_os_servico_id, tipo_tempo, data_inicio,
                     data_fim, estado, segundos_ativos)
                values (?, ?, ?, 'EXECUCAO', current_timestamp - interval '30 minutes',
                        current_timestamp - interval '5 minutes', 'FINALIZADO', 1500)
                """, oficina.empresaId(), osConcluida, itemConcluido);

        PortalLinkAtivo outraOficina = criarVinculoAtivo("PAT07-OUTRA");
        long outroVeiculo = criarVeiculo(outraOficina, "PAT7999", "Marca Outra", "Modelo Outra");
        long statusOutraOficina = criarStatusOs(outraOficina.empresaId(), "EM_EXECUCAO");
        long osOutraOficina = criarOsComStatus(outraOficina, outroVeiculo,
                "PAT7-O-" + outraOficina.empresaId(), statusOutraOficina);
        long itemOutraOficina = criarItemServicoEmExecucao(outraOficina.empresaId(), osOutraOficina, true);
        jdbc.update("""
                insert into public.tempos_execucao
                    (empresa_id, ordem_servico_id, item_os_servico_id, tipo_tempo, data_inicio,
                     estado, segundos_ativos, trecho_inicio)
                values (?, ?, ?, 'EXECUCAO', current_timestamp, 'EM_EXECUCAO', 0, current_timestamp)
                """, outraOficina.empresaId(), osOutraOficina, itemOutraOficina);

        var resposta = mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$[0].ordemServico").value("PAT7-R-" + oficina.empresaId()))
                .andExpect(jsonPath("$[0].etapa").value("EM_EXECUCAO"))
                .andExpect(jsonPath("$[0].execucaoIniciadaEm").isNotEmpty())
                .andReturn();
        assertThat(resposta.getResponse().getContentAsString())
                .doesNotContain("PAT7-S-", "PAT7-F-", "PAT7-O-", "ordemServicoId", "funcionarioId",
                        "segundosAtivos", "observacoes", "descricaoAtividade");
        assertThat(jdbc.queryForObject("select count(*) from public.tempos_execucao where item_os_servico_id=? and estado='EM_EXECUCAO'",
                Integer.class, itemExecucaoReal)).isEqualTo(1);

        mvc.perform(get("/v1/portal/servicos/andamentos").header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void statusProntoParaRetiradaDeManutencaoRespeitaPreferenciaEExibidoSemRegistrarEntrega() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT11-PRONTO");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT1101", "Marca Retirada", "Modelo Retirada");
        long statusExecucao = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='EM_EXECUCAO' and ativo=true
                """, Long.class, oficina.empresaId());
        long statusProntoRetirada = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long ordemServico = criarOsComStatus(oficina, veiculoId,
                "PAT11-R-" + oficina.empresaId(), statusExecucao);
        long contaPortal = jdbc.queryForObject("select conta_id from public.vinculos_portal where id=?",
                Long.class, Long.parseLong(oficina.vinculoId()));
        jdbc.update("""
                INSERT INTO public.preferencias_portal (conta_id, finalidade, canal, habilitada, versao)
                SELECT ?, finalidade, canal, true, 1
                FROM (VALUES ('AGENDAMENTO'), ('ORCAMENTO'), ('SERVICO'), ('RETIRADA'), ('MANUTENCAO')) f(finalidade)
                CROSS JOIN (VALUES ('PORTAL'), ('EMAIL')) c(canal)
                """, contaPortal);
        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=false
                WHERE conta_id=? AND finalidade='MANUTENCAO' AND canal='EMAIL'
                """, contaPortal);
        long templateStatus = jdbc.queryForObject("""
                INSERT INTO public.com_templates_comunicacao
                    (empresa_id,nome,tipo_template,categoria,assunto,conteudo,data_cadastro)
                VALUES (?, 'Status de serviço Portal QA', 'EMAIL', 'STATUS_OS', 'Status {{STATUS}}',
                        'A ordem {{OS_NUMERO}} foi atualizada para {{STATUS}}.', CURRENT_TIMESTAMP)
                RETURNING id
                """, Long.class, oficina.empresaId());
        jdbc.update("""
                UPDATE public.status_os SET notifica_cliente=true, template_notificacao_id=?
                WHERE empresa_id=? AND id=?
                """, templateStatus, oficina.empresaId(), statusProntoRetirada);
        org.mockito.Mockito.clearInvocations(emailSender);
        org.mockito.Mockito.doThrow(new AssertionError("O e-mail do Portal deve respeitar a preferência operacional."))
                .when(emailSender).sendEmail(org.mockito.ArgumentMatchers.anyString(),
                        org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString());

        mvc.perform(put("/v1/ordens-servico/{id}/status", ordemServico)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("statusId", statusProntoRetirada, "versao", 0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.statusId").value(statusProntoRetirada));

        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.notificacoes_portal
                WHERE vinculo_id=? AND finalidade='MANUTENCAO' AND recurso_tipo='ORDEM_SERVICO' AND recurso_id=?
                """, Integer.class, Long.parseLong(oficina.vinculoId()), Long.toString(ordemServico))).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                SELECT titulo FROM public.notificacoes_portal
                WHERE vinculo_id=? AND finalidade='MANUTENCAO' AND recurso_id=?
                """, String.class, Long.parseLong(oficina.vinculoId()), Long.toString(ordemServico)))
                .isEqualTo("Atualização da manutenção");
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.outbox_portal
                WHERE tipo_evento='NOTIFICACAO_OPERACIONAL_EMAIL' AND destinatario_digest=?
                """, Integer.class, portalTokens.hmac("OUTBOX_DESTINATARIO", oficina.email()))).isZero();
        org.mockito.Mockito.verify(emailSender, org.mockito.Mockito.never()).sendEmail(
                org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString());

        mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$[0].ordemServico").value("PAT11-R-" + oficina.empresaId()))
                .andExpect(jsonPath("$[0].etapa").value("PRONTO_RETIRADA"))
                .andExpect(jsonPath("$[0].prontoRetiradaEm").isNotEmpty())
                .andExpect(jsonPath("$[0].execucaoIniciadaEm").value(org.hamcrest.Matchers.nullValue()));

        assertThat(jdbc.queryForObject("select s.codigo from public.ordens_servico os join public.status_os s on s.id=os.status_id and s.empresa_id=os.empresa_id where os.id=? and os.empresa_id=?",
                String.class, ordemServico, oficina.empresaId())).isEqualTo("PRONTO_RETIRADA");
        assertThat(jdbc.queryForObject("select data_atualizacao is not null from public.ordens_servico where id=? and empresa_id=?",
                Boolean.class, ordemServico, oficina.empresaId())).isTrue();
        assertThat(jdbc.queryForObject("select data_entrega is null from public.ordens_servico where id=? and empresa_id=?",
                Boolean.class, ordemServico, oficina.empresaId())).isTrue();

        mvc.perform(get("/v1/portal/servicos/andamentos").header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void statusDeOSDeReparoUsaPreferenciaDeServico() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("NOTIF-REPARO");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "NTFREPARO1", "Marca Reparo", "Modelo Reparo");
        long statusExecucao = jdbc.queryForObject("""
                SELECT id FROM public.status_os WHERE empresa_id=? AND codigo='EM_EXECUCAO' AND ativo=true
                """, Long.class, oficina.empresaId());
        long statusProntoRetirada = jdbc.queryForObject("""
                SELECT id FROM public.status_os WHERE empresa_id=? AND codigo='PRONTO_RETIRADA' AND ativo=true
                """, Long.class, oficina.empresaId());
        long ordemServico = criarOsComStatus(oficina, veiculoId,
                "NTF-REPARO-" + oficina.empresaId(), statusExecucao);
        jdbc.update("UPDATE public.ordens_servico SET tipo_os='REPARO' WHERE empresa_id=? AND id=?",
                oficina.empresaId(), ordemServico);
        long contaPortal = jdbc.queryForObject("SELECT conta_id FROM public.vinculos_portal WHERE id=?",
                Long.class, Long.parseLong(oficina.vinculoId()));
        jdbc.update("""
                INSERT INTO public.preferencias_portal (conta_id, finalidade, canal, habilitada, versao)
                SELECT ?, finalidade, canal, true, 1
                FROM (VALUES ('AGENDAMENTO'), ('ORCAMENTO'), ('SERVICO'), ('RETIRADA'), ('MANUTENCAO')) f(finalidade)
                CROSS JOIN (VALUES ('PORTAL'), ('EMAIL')) c(canal)
                """, contaPortal);
        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=false
                WHERE conta_id=? AND finalidade='SERVICO' AND canal='EMAIL'
                """, contaPortal);
        jdbc.update("UPDATE public.status_os SET notifica_cliente=true WHERE empresa_id=? AND id=?",
                oficina.empresaId(), statusProntoRetirada);

        mvc.perform(put("/v1/ordens-servico/{id}/status", ordemServico)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("statusId", statusProntoRetirada, "versao", 0))))
                .andExpect(status().isOk());

        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.notificacoes_portal
                WHERE vinculo_id=? AND finalidade='SERVICO' AND recurso_tipo='ORDEM_SERVICO' AND recurso_id=?
                """, Integer.class, Long.parseLong(oficina.vinculoId()), Long.toString(ordemServico))).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.notificacoes_portal
                WHERE vinculo_id=? AND finalidade='MANUTENCAO' AND recurso_tipo='ORDEM_SERVICO' AND recurso_id=?
                """, Integer.class, Long.parseLong(oficina.vinculoId()), Long.toString(ordemServico))).isZero();
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.outbox_portal
                WHERE tipo_evento='NOTIFICACAO_OPERACIONAL_EMAIL' AND destinatario_digest=?
                """, Integer.class, portalTokens.hmac("OUTBOX_DESTINATARIO", oficina.email()))).isZero();
    }

    @Test
    void entregaRealExigeRecepcaoEProntidaoERegistraInstanteNoPatioENaOrdem() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT12-ENTREGA");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT1201", "Marca Entrega", "Modelo Entrega");
        long statusProntoRetirada = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long ordemServico = criarOsComStatus(oficina, veiculoId,
                "PAT12-R-" + oficina.empresaId(), statusProntoRetirada);
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA entrega',current_date,'ATIVO',current_timestamp,0)
                returning id
                """, Long.class, oficina.empresaId(), "PAT12" + oficina.empresaId());
        long atividadeId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,ordem_servico_id,
                     data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,?,current_timestamp,current_timestamp + interval '1 day','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId,
                statusProntoRetirada, ordemServico);

        mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select saida_real is null from public.patio_atividades where id=?",
                Boolean.class, atividadeId)).isTrue();
        assertThat(jdbc.queryForObject("select data_entrega is null from public.ordens_servico where id=?",
                Boolean.class, ordemServico)).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_eventos where atividade_id=? and tipo='ENTREGUE'",
                Integer.class, atividadeId)).isZero();

        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.recepcaoRealEm").isNotEmpty());
        long statusEmExecucao = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='EM_EXECUCAO' and ativo=true
                """, Long.class, oficina.empresaId());
        jdbc.update("update public.ordens_servico set status_id=? where empresa_id=? and id=?",
                statusEmExecucao, oficina.empresaId(), ordemServico);
        mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select data_entrega is null from public.ordens_servico where id=?",
                Boolean.class, ordemServico)).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_eventos where atividade_id=? and tipo='ENTREGUE'",
                Integer.class, atividadeId)).isZero();
        jdbc.update("update public.ordens_servico set status_id=? where empresa_id=? and id=?",
                statusProntoRetirada, oficina.empresaId(), ordemServico);
        String somenteLeitura = login(oficina.empresaId(),
                "leitor-entrega-" + oficina.empresaId() + "@example.invalid", "LEITOR");
        mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                        .header("Authorization", "Bearer " + somenteLeitura)
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isForbidden());

        var entrega = mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.estado").value("CONCLUIDA"))
                .andExpect(jsonPath("$.data.saidaReal").isNotEmpty())
                .andExpect(jsonPath("$.data.ordemStatusCodigo").value("ENTREGUE"))
                .andReturn();
        String saidaReal = json.readTree(entrega.getResponse().getContentAsString())
                .path("data").path("saidaReal").asText();
        assertThat(saidaReal).isNotBlank();
        assertThat(jdbc.queryForObject("""
                select a.saida_real=os.data_entrega and a.saida_real=e.data_cadastro
                from public.patio_atividades a
                join public.ordens_servico os on os.id=a.ordem_servico_id and os.empresa_id=a.empresa_id
                join public.patio_atividade_eventos e on e.atividade_id=a.id and e.empresa_id=a.empresa_id
                    and e.tipo='ENTREGUE'
                where a.empresa_id=? and a.id=? and os.id=?
                """, Boolean.class, oficina.empresaId(), atividadeId, ordemServico)).isTrue();
        assertThat(jdbc.queryForObject("""
                select r.data_cadastro <= e.data_cadastro
                from public.patio_atividade_eventos r
                join public.patio_atividade_eventos e
                  on e.empresa_id=r.empresa_id and e.atividade_id=r.atividade_id and e.tipo='ENTREGUE'
                where r.empresa_id=? and r.atividade_id=? and r.tipo='RECEBIDA'
                """, Boolean.class, oficina.empresaId(), atividadeId)).isTrue();
        assertThat(jdbc.queryForObject("""
                select s.codigo from public.ordens_servico os
                join public.status_os s on s.id=os.status_id and s.empresa_id=os.empresa_id
                where os.empresa_id=? and os.id=?
                """, String.class, oficina.empresaId(), ordemServico)).isEqualTo("ENTREGUE");
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.notificacoes_portal
                WHERE vinculo_id=? AND finalidade='RETIRADA' AND recurso_tipo='RETIRADA'
                  AND recurso_id=? AND titulo='Veículo entregue'
                """, Integer.class, Long.parseLong(oficina.vinculoId()), Long.toString(atividadeId))).isEqualTo(1);
        mvc.perform(get("/v1/portal/notificacoes").header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].titulo").value("Veículo entregue"));

        mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.saidaReal").value(saidaReal));
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_eventos where empresa_id=? and atividade_id=? and tipo='ENTREGUE'",
                Integer.class, oficina.empresaId(), atividadeId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.notificacoes_portal
                WHERE vinculo_id=? AND finalidade='RETIRADA' AND recurso_id=?
                """, Integer.class, Long.parseLong(oficina.vinculoId()), Long.toString(atividadeId))).isEqualTo(1);
        mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));
        mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isForbidden());
    }

    @Test
    void cancelamentoDeAtividadeComVeiculoRecebidoPreservaCustodia() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT13-CANCELAMENTO");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT1301", "Marca Custódia", "Modelo Custódia");
        long statusAtividade = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA custódia',current_date,'ATIVO',current_timestamp,0)
                returning id
                """, Long.class, oficina.empresaId(), "PAT13" + oficina.empresaId());
        long atividadeRecebida = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,
                     data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,current_timestamp,current_timestamp + interval '1 day','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId, statusAtividade);
        long atividadeSemRecepcao = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,
                     data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,current_timestamp,current_timestamp + interval '1 day','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId, statusAtividade);

        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeRecebida)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        mvc.perform(delete("/v1/patio/atividades/{id}", atividadeRecebida)
                        .param("versao", "0")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select estado from public.patio_atividades where empresa_id=? and id=?",
                String.class, oficina.empresaId(), atividadeRecebida)).isEqualTo("ATIVA");
        assertThat(jdbc.queryForObject("select saida_real is null from public.patio_atividades where id=?",
                Boolean.class, atividadeRecebida)).isTrue();
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='RECEBIDA'
                """, Integer.class, oficina.empresaId(), atividadeRecebida)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo in ('CANCELADA','ENTREGUE')
                """, Integer.class, oficina.empresaId(), atividadeRecebida)).isZero();
        mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recepcoes.length()").value(1));

        mvc.perform(delete("/v1/patio/atividades/{id}", atividadeSemRecepcao)
                        .param("versao", "0")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select estado from public.patio_atividades where empresa_id=? and id=?",
                String.class, oficina.empresaId(), atividadeSemRecepcao)).isEqualTo("CANCELADA");
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='CANCELADA'
                """, Integer.class, oficina.empresaId(), atividadeSemRecepcao)).isEqualTo(1);
    }

    @Test
    void saidaPrevistaVencidaNaoRegistraEntregaOuSaidaFisica() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT14-SAIDA-PREVISTA");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT1401", "Marca Prevista", "Modelo Previsto");
        long statusProntoRetirada = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long ordemServico = criarOsComStatus(oficina, veiculoId,
                "PAT14-R-" + oficina.empresaId(), statusProntoRetirada);
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA previsão',current_date,'ATIVO',current_timestamp,0)
                returning id
                """, Long.class, oficina.empresaId(), "PAT14" + oficina.empresaId());
        long atividadeId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,ordem_servico_id,
                     data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,?,current_timestamp - interval '4 hours',
                        current_timestamp - interval '1 hour','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId,
                statusProntoRetirada, ordemServico);

        mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$[0].ordemServico").value("PAT14-R-" + oficina.empresaId()))
                .andExpect(jsonPath("$[0].etapa").value("PRONTO_RETIRADA"))
                .andExpect(jsonPath("$[0].prontoRetiradaEm").isNotEmpty());
        mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recepcoes").isEmpty());
        assertThat(jdbc.queryForObject("""
                select saida_prevista < current_timestamp and saida_real is null
                from public.patio_atividades where empresa_id=? and id=?
                """, Boolean.class, oficina.empresaId(), atividadeId)).isTrue();
        assertThat(jdbc.queryForObject("""
                select data_entrega is null from public.ordens_servico where empresa_id=? and id=?
                """, Boolean.class, oficina.empresaId(), ordemServico)).isTrue();
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo in ('RECEBIDA','ENTREGUE')
                """, Integer.class, oficina.empresaId(), atividadeId)).isZero();
    }

    @Test
    void previsaoAusenteOuAtrasadaPermaneceFielAoRegistroDaOs() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT25-PREVISAO-PORTAL");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT2501", "Marca Previsão", "Modelo Previsão");
        long statusProntoRetirada = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        String ordemSemPrevisao = "P25N" + oficina.empresaId();
        String ordemPrevisaoAtrasada = "P25A" + oficina.empresaId();
        long osSemPrevisao = criarOsComStatus(oficina, veiculoId, ordemSemPrevisao, statusProntoRetirada);
        LocalDateTime previsaoPassada = LocalDateTime.now().minusDays(1).withNano(0);
        long osPrevisaoPassada = criarOsComStatus(oficina, veiculoId, ordemPrevisaoAtrasada, statusProntoRetirada);
        jdbc.update("update public.ordens_servico set data_promessa=null where empresa_id=? and id=?",
                oficina.empresaId(), osSemPrevisao);
        jdbc.update("update public.ordens_servico set data_promessa=? where empresa_id=? and id=?",
                previsaoPassada, oficina.empresaId(), osPrevisaoPassada);

        var resposta = mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control",
                        org.hamcrest.Matchers.containsString("no-store")))
                .andReturn();
        JsonNode andamentos = json.readTree(resposta.getResponse().getContentAsString(StandardCharsets.UTF_8));
        JsonNode semPrevisao = encontrarAndamento(andamentos, ordemSemPrevisao);
        JsonNode atrasada = encontrarAndamento(andamentos, ordemPrevisaoAtrasada);
        assertThat(semPrevisao.path("etapa").asText()).isEqualTo("PRONTO_RETIRADA");
        assertThat(semPrevisao.path("previsaoEntrega").isNull()).isTrue();
        assertThat(atrasada.path("etapa").asText()).isEqualTo("PRONTO_RETIRADA");
        assertThat(atrasada.path("previsaoEntrega").asText()).isEqualTo(previsaoPassada.toString());
        assertThat(jdbc.queryForObject("select data_promessa is null from public.ordens_servico where id=? and empresa_id=?",
                Boolean.class, osSemPrevisao, oficina.empresaId())).isTrue();
        assertThat(jdbc.queryForObject("select data_promessa from public.ordens_servico where id=? and empresa_id=?",
                LocalDateTime.class, osPrevisaoPassada, oficina.empresaId())).isEqualTo(previsaoPassada);
        assertThat(jdbc.queryForObject("select bool_and(data_entrega is null) from public.ordens_servico where id in (?,?) and empresa_id=?",
                Boolean.class, osSemPrevisao, osPrevisaoPassada, oficina.empresaId())).isTrue();
    }

    @Test
    void statusCustomizadoSemMapeamentoNaoInventaEtapaNoPortal() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT26-STATUS-CUSTOM");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT2601", "Marca Status", "Modelo Status");
        long statusProntoRetirada = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long statusCustomizado = jdbc.queryForObject("""
                insert into public.status_os(empresa_id,nome,codigo,sistema,ativo,data_cadastro)
                values (?,'Etapa customizada CT-PAT-026','PAT26_CUSTOM',false,true,current_timestamp) returning id
                """, Long.class, oficina.empresaId());
        String ordemConhecida = "P26R" + oficina.empresaId();
        String ordemCustomizada = "P26C" + oficina.empresaId();
        criarOsComStatus(oficina, veiculoId, ordemConhecida, statusProntoRetirada);
        long osCustomizada = criarOsComStatus(oficina, veiculoId, ordemCustomizada, statusCustomizado);

        var resposta = mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                .andReturn();
        JsonNode andamentos = json.readTree(resposta.getResponse().getContentAsString(StandardCharsets.UTF_8));
        JsonNode etapaConhecida = encontrarAndamento(andamentos, ordemConhecida);
        assertThat(etapaConhecida.path("etapa").asText()).isEqualTo("PRONTO_RETIRADA");
        assertThat(andamentos.toString()).doesNotContain(ordemCustomizada, "PAT26_CUSTOM", "Etapa customizada CT-PAT-026");
        assertThat(jdbc.queryForObject("select codigo from public.status_os where id=? and empresa_id=?",
                String.class, statusCustomizado, oficina.empresaId())).isEqualTo("PAT26_CUSTOM");
        assertThat(jdbc.queryForObject("select status_id from public.ordens_servico where id=? and empresa_id=?",
                Long.class, osCustomizada, oficina.empresaId())).isEqualTo(statusCustomizado);
    }

    @Test
    void historicoDeRecepcoesPortalListaMaisRecentePrimeiro() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT27-ORDEM-HISTORICO");
        long veiculoId = criarVeiculo(oficina, "PAT2701", "Marca Histórico", "Modelo Histórico");
        long status = criarStatusOs(oficina.empresaId(), "PAT27");
        long funcionario = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA histórico',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficina.empresaId(), "PAT27" + oficina.empresaId());
        long atividadeAntiga = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,current_timestamp - interval '6 days',current_timestamp - interval '1 day','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionario, status);
        long atividadeRecente = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,current_timestamp - interval '2 days',current_timestamp + interval '1 day','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionario, status);
        for (long atividade : List.of(atividadeAntiga, atividadeRecente)) {
            mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividade)
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                    .andExpect(status().isOk());
        }
        jdbc.update("update public.patio_atividade_eventos set data_cadastro=current_timestamp - interval '5 days' where empresa_id=? and atividade_id=? and tipo='RECEBIDA'",
                oficina.empresaId(), atividadeAntiga);
        jdbc.update("update public.patio_atividade_eventos set data_cadastro=current_timestamp - interval '1 day' where empresa_id=? and atividade_id=? and tipo='RECEBIDA'",
                oficina.empresaId(), atividadeRecente);

        var resposta = mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.recepcoes", org.hamcrest.Matchers.hasSize(2)))
                .andReturn();
        JsonNode recepcoes = json.readTree(resposta.getResponse().getContentAsString(StandardCharsets.UTF_8)).path("recepcoes");
        LocalDateTime maisRecente = LocalDateTime.parse(recepcoes.get(0).path("recebidaEm").asText());
        LocalDateTime maisAntiga = LocalDateTime.parse(recepcoes.get(1).path("recebidaEm").asText());
        assertThat(maisRecente).isAfter(maisAntiga);
        assertThat(maisRecente).isEqualTo(jdbc.queryForObject("select data_cadastro from public.patio_atividade_eventos where empresa_id=? and atividade_id=? and tipo='RECEBIDA'",
                LocalDateTime.class, oficina.empresaId(), atividadeRecente));
        assertThat(maisAntiga).isEqualTo(jdbc.queryForObject("select data_cadastro from public.patio_atividade_eventos where empresa_id=? and atividade_id=? and tipo='RECEBIDA'",
                LocalDateTime.class, oficina.empresaId(), atividadeAntiga));
    }

    @Test
    void comprovanteEntradaPdfExigeEventoRealEVinculoAoVeiculo() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT29-COMPROVANTE-ENTRADA");
        long veiculoId = criarVeiculo(oficina, "PAT2901", "Marca Comprovante", "Modelo Comprovante");
        long outroVeiculoId = criarVeiculo(oficina, "PAT2902", "Marca Outro", "Modelo Outro");
        long statusId = criarStatusOs(oficina.empresaId(), "PAT29");
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA comprovante',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficina.empresaId(), "PAT29" + oficina.empresaId());
        LocalDateTime previsaoFutura = LocalDateTime.now().plusDays(17).withNano(0);
        String observacaoInterna = "CTPAT29_OBSERVACAO_INTERNA_NAO_INCLUIR_" + oficina.empresaId();
        var atividadeCriada = mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficina.clienteId(),
                                "veiculoId", veiculoId, "orcamentistaId", funcionarioId,
                                "statusOSId", statusId, "dataEntrada", previsaoFutura,
                                "saidaPrevista", previsaoFutura.plusHours(3),
                                "observacaoInicial", observacaoInterna, "gerarOrdemServico", false))))
                .andExpect(status().isOk()).andReturn();
        long atividadeId = json.readTree(atividadeCriada.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        var historicoPrevisto = mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.recepcoes", org.hamcrest.Matchers.hasSize(0)))
                .andReturn();
        assertThat(historicoPrevisto.getResponse().getContentAsString()).doesNotContain(observacaoInterna);

        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        long eventoId = jdbc.queryForObject("""
                select id from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='RECEBIDA'
                """, Long.class, oficina.empresaId(), atividadeId);
        LocalDateTime recebidaEm = jdbc.queryForObject("""
                select data_cadastro from public.patio_atividade_eventos
                where empresa_id=? and id=? and tipo='RECEBIDA'
                """, LocalDateTime.class, oficina.empresaId(), eventoId);

        var historicoReal = mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.recepcoes", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$.recepcoes[0].id").value(Long.toString(eventoId)))
                .andExpect(jsonPath("$.recepcoes[0].recebidaEm").value(recebidaEm.toString()))
                .andReturn();
        assertThat(historicoReal.getResponse().getContentAsString()).doesNotContain(observacaoInterna);
        PortalLinkAtivo outraOficina = criarVinculoAtivo("OUTRO-PAT29-COMPROVANTE");
        String canarioEmpresaGlobal = "CTDOC008_EMPRESA_GLOBAL_" + outraOficina.empresaId();
        String canarioVeiculoGlobal = "CTDOC008_VEICULO_GLOBAL_" + outraOficina.empresaId();
        jdbc.update("update public.empresa set nome_fantasia=?,razao_social=? where id=?",
                canarioEmpresaGlobal, canarioEmpresaGlobal, outraOficina.empresaId());
        criarVeiculo(outraOficina, "DOC008OUT", canarioVeiculoGlobal, "Modelo de outra oficina");

        var respostaPdf = mvc.perform(get("/v1/portal/veiculos/{veiculoId}/recepcoes/{eventoId}/comprovante.pdf",
                        veiculoId, eventoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString(Long.toString(eventoId))))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andReturn();
        byte[] pdf = respostaPdf.getResponse().getContentAsByteArray();
        assertThat(new String(pdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");
        assertThat(pdf.length).isGreaterThan(1000);
        PdfReader leitor = new PdfReader(pdf);
        String texto;
        try {
            texto = new PdfTextExtractor(leitor).getTextFromPage(1);
        } finally {
            leitor.close();
        }
        DateTimeFormatter formatoComprovante = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
        assertThat(texto).contains("NERITECH AUTO", "ENTRADA FÍSICA REGISTRADA EM",
                "Documento emitido a partir do evento físico de recepção registrado pela oficina.",
                "Oficina", "PAT2901", "Marca Comprovante Modelo Comprovante",
                formatoComprovante.format(recebidaEm), Long.toString(eventoId));
        assertThat(texto).doesNotContain(observacaoInterna,
                previsaoFutura.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")),
                canarioEmpresaGlobal, canarioVeiculoGlobal, "Modelo de outra oficina");

        mvc.perform(get("/v1/portal/veiculos/{veiculoId}/recepcoes/{eventoId}/comprovante.pdf",
                        veiculoId, Long.MAX_VALUE)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos/{veiculoId}/recepcoes/{eventoId}/comprovante.pdf",
                        outroVeiculoId, eventoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos/{veiculoId}/recepcoes/{eventoId}/comprovante.pdf",
                        veiculoId, eventoId)
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos/{veiculoId}/recepcoes/{eventoId}/comprovante.pdf",
                        veiculoId, eventoId)
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void comprovantePagamentoPortalExigeQuitacaoEIsolaClienteEOficina() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("DOC007-FINANCEIRO");
        PortalLinkAtivo outraOficina = criarVinculoAtivo("DOC007-OUTRA-OFICINA");
        long formaPagamento = jdbc.queryForObject("""
                insert into public.fin_formas_pagamento (empresa_id,nome,tipo,ativo,data_cadastro)
                values (?,'PIX QA','PIX',true,current_timestamp) returning id
                """, Long.class, oficina.empresaId());
        String notaInterna = "CT_DOC_007_OBSERVACAO_FINANCEIRA_INTERNA";
        long pagamentoConfirmado = criarPagamentoPortal(oficina.empresaId(), oficina.clienteId(), formaPagamento,
                "PG-DOC007-PAGO", "CONFIRMADO", notaInterna);
        long pagamentoPendente = criarPagamentoPortal(oficina.empresaId(), oficina.clienteId(), formaPagamento,
                "PG-DOC007-PENDENTE", "PENDENTE", "Pendente não deve aparecer");
        long clienteAlheio = cliente(oficina.empresaId(), "doc007-outro-cliente-" + oficina.empresaId() + "@example.invalid");
        long pagamentoClienteAlheio = criarPagamentoPortal(oficina.empresaId(), clienteAlheio, formaPagamento,
                "PG-DOC007-OUTRO-CLIENTE", "CONFIRMADO", "Outro cliente");
        long formaOutraOficina = jdbc.queryForObject("""
                insert into public.fin_formas_pagamento (empresa_id,nome,tipo,ativo,data_cadastro)
                values (?,'PIX QA B','PIX',true,current_timestamp) returning id
                """, Long.class, outraOficina.empresaId());
        long pagamentoOutraOficina = criarPagamentoPortal(outraOficina.empresaId(), outraOficina.clienteId(),
                formaOutraOficina, "PG-DOC007-OUTRA-OFICINA", "CONFIRMADO", "Outra oficina");

        var listagem = mvc.perform(get("/v1/portal/documentos")
                        .param("tipo", "COMPROVANTE_PAGAMENTO")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].id").value("P-" + pagamentoConfirmado))
                .andExpect(jsonPath("$.items[0].tipo").value("COMPROVANTE_PAGAMENTO"))
                .andExpect(jsonPath("$.items[0].veiculoId").value(org.hamcrest.Matchers.nullValue()))
                .andReturn();
        assertThat(listagem.getResponse().getContentAsString())
                .doesNotContain("PG-DOC007-PENDENTE", "PG-DOC007-OUTRO-CLIENTE", "PG-DOC007-OUTRA-OFICINA");

        var pdfResposta = mvc.perform(get("/v1/portal/documentos/pagamentos/{id}/pdf", pagamentoConfirmado)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("comprovante-pagamento-" + pagamentoConfirmado)))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andReturn();
        byte[] pdf = pdfResposta.getResponse().getContentAsByteArray();
        assertThat(new String(pdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");
        PdfReader leitor = new PdfReader(pdf);
        String texto;
        try {
            texto = new PdfTextExtractor(leitor).getTextFromPage(1);
        } finally {
            leitor.close();
        }
        assertThat(texto).contains("Comprovante de pagamento", "PG-DOC007-PAGO", "Cliente Portal QA", "PIX QA", "125,50");
        assertThat(texto).doesNotContain(notaInterna, "Conta Creditada", "CONTA BANCÁRIA");

        for (long pagamentoNegado : List.of(pagamentoPendente, pagamentoClienteAlheio, pagamentoOutraOficina)) {
            mvc.perform(get("/v1/portal/documentos/pagamentos/{id}/pdf", pagamentoNegado)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isNotFound());
        }
        mvc.perform(get("/v1/portal/documentos/pagamentos/{id}/pdf", pagamentoConfirmado)
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/documentos/pagamentos/{id}/pdf", pagamentoConfirmado)
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void pedidoDeAgendamentoPorTurnoUsaAgendaSemReservarHorarioEIsolaVeiculo() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD01-PORTAL");
        PortalLinkAtivo outraOficina = criarVinculoAtivo("AGD01-OUTRA-OFICINA");
        long veiculoAutorizado = criarVeiculo(oficina, "AGD01A01", "Marca QA", "Modelo autorizado");
        long veiculoDeTerceiro = criarVeiculo(outraOficina, "AGD01B02", "Marca QA", "Modelo alheio");
        var dataPreferida = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(3);
        String chaveIdempotencia = java.util.UUID.randomUUID().toString();
        int agendamentosAntes = jdbc.queryForObject(
                "select count(*) from public.agd_agendamentos where empresa_id=?", Integer.class, oficina.empresaId());
        int pedidosAntes = jdbc.queryForObject(
                "select count(*) from public.agd_lista_espera where empresa_id=? and cliente_id=?",
                Integer.class, oficina.empresaId(), oficina.clienteId());
        var body = Map.of("veiculoId", veiculoAutorizado, "servicoDesejado", "Revisão preventiva",
                "dataPreferida", dataPreferida.toString(), "periodoPreferido", "MANHA",
                "observacoes", "Verificar ruído ao ligar");

        var criado = mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", chaveIdempotencia)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.repetida").value(false))
                .andExpect(jsonPath("$.status").value("AGUARDANDO"))
                .andExpect(jsonPath("$.periodoPreferido").value("MANHA"))
                .andExpect(jsonPath("$.dataPreferida").value(dataPreferida.toString()))
                .andExpect(jsonPath("$.veiculoId").value(Long.toString(veiculoAutorizado)))
                .andExpect(jsonPath("$.servicoDesejado").value("Revisão preventiva"))
                .andReturn();
        String id = json.readTree(criado.getResponse().getContentAsString()).path("id").asText();
        assertThat(id).matches("[1-9][0-9]{0,18}");
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_lista_espera
                where id=? and empresa_id=? and cliente_id=? and veiculo_id=?
                  and data_preferida=? and periodo_preferido='MANHA'
                  and servicos_desejados='Revisão preventiva' and status='AGUARDANDO'
                  and email_contato=? and telefone_contato=''
                """, Integer.class, Long.parseLong(id), oficina.empresaId(), oficina.clienteId(),
                veiculoAutorizado, java.sql.Date.valueOf(dataPreferida), oficina.email())).isEqualTo(1);
        assertThat(jdbc.queryForObject(
                "select count(*) from public.agd_agendamentos where empresa_id=?", Integer.class, oficina.empresaId()))
                .isEqualTo(agendamentosAntes);
        assertThat(jdbc.queryForObject(
                "select count(*) from public.agd_lista_espera where empresa_id=? and cliente_id=?",
                Integer.class, oficina.empresaId(), oficina.clienteId())).isEqualTo(pedidosAntes + 1);

        mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("veiculoId", veiculoAutorizado,
                                "servicoDesejado", "Serviço no passado", "dataPreferida", dataPreferida.minusDays(5).toString(),
                                "periodoPreferido", "TARDE", "observacoes", ""))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("veiculoId", veiculoDeTerceiro,
                                "servicoDesejado", "Serviço de terceiro", "dataPreferida", dataPreferida.toString(),
                                "periodoPreferido", "TARDE", "observacoes", ""))))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(id))
                .andExpect(jsonPath("$[0].emailContato").doesNotExist())
                .andExpect(jsonPath("$[0].telefoneContato").doesNotExist())
                .andExpect(jsonPath("$[0].urgencia").doesNotExist());
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void repeticaoDaSolicitacaoDeAgendamentoEhIdempotente() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD04-PORTAL-IDEMPOTENCIA");
        long veiculo = criarVeiculo(oficina, "AGD04A04", "Marca QA", "Modelo QA");
        var dataPreferida = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(4);
        String chaveIdempotencia = java.util.UUID.randomUUID().toString();
        var body = Map.of("veiculoId", veiculo, "servicoDesejado", "Revisão de freios",
                "dataPreferida", dataPreferida.toString(), "periodoPreferido", "TARDE",
                "observacoes", "Checar ruído na frenagem");

        var primeiraResposta = mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", chaveIdempotencia)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.repetida").value(false))
                .andReturn();
        String idPrimeiro = json.readTree(primeiraResposta.getResponse().getContentAsString()).path("id").asText();

        mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", chaveIdempotencia)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(idPrimeiro))
                .andExpect(jsonPath("$.repetida").value(true));

        var payloadDiferente = new java.util.HashMap<>(body);
        payloadDiferente.put("servicoDesejado", "Revisão de suspensão");
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", chaveIdempotencia)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(payloadDiferente)))
                .andExpect(status().isConflict());

        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_lista_espera
                where empresa_id=? and cliente_id=? and veiculo_id=? and data_preferida=?
                  and servicos_desejados='Revisão de freios' and status='AGUARDANDO'
                """, Integer.class, oficina.empresaId(), oficina.clienteId(), veiculo,
                java.sql.Date.valueOf(dataPreferida))).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_solicitacoes_portal_idempotencia
                where empresa_id=? and cliente_id=?
                  and conta_portal_id=(select id from public.contas_portal where email_normalizado=?)
                  and vinculo_id=?
                  and chave_idempotencia=? and payload_sha256 ~ '^[0-9a-f]{64}$'
                """, Integer.class, oficina.empresaId(), oficina.clienteId(), oficina.email(),
                Long.parseLong(oficina.vinculoId()), java.util.UUID.fromString(chaveIdempotencia))).isEqualTo(1);
    }

    @Test
    void oficinaConfirmaSolicitacaoPortalComHorarioRealEIsolamentoDoTenant() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD05-CONFIRMACAO-OFICINA");
        PortalLinkAtivo outraOficina = criarVinculoAtivo("AGD05-OUTRA-OFICINA");
        long veiculo = criarVeiculo(oficina, "AGD05A05", "Marca QA", "Modelo confirmado");
        long veiculoOutroTenant = criarVeiculo(outraOficina, "AGD05B06", "Marca QA", "Modelo de outra oficina");
        var dataPreferida = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(5);
        String chave = java.util.UUID.randomUUID().toString();
        var pedido = Map.of("veiculoId", veiculo, "servicoDesejado", "Revisão de suspensão",
                "dataPreferida", dataPreferida.toString(), "periodoPreferido", "MANHA", "observacoes", "Ruído dianteiro");
        String pedidoCriado = mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).header("Idempotency-Key", chave)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(pedido)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long pedidoId = json.readTree(pedidoCriado).path("id").asLong();

        String pedidoOutroTenant = mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId())
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("veiculoId", veiculoOutroTenant,
                                "servicoDesejado", "Pedido privado", "dataPreferida", dataPreferida.toString(),
                                "periodoPreferido", "MANHA", "observacoes", "Canário de outra empresa"))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long pedidoOutroTenantId = json.readTree(pedidoOutroTenant).path("id").asLong();

        mvc.perform(get("/v1/agendamentos/solicitacoes-portal")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$.data[0].id").value(pedidoId))
                .andExpect(jsonPath("$.data[0].periodoPreferido").value("MANHA"))
                .andExpect(jsonPath("$.data[0].telefone").doesNotExist())
                .andExpect(jsonPath("$.data[0].email").doesNotExist());

        var horario = Map.of("dataAgendamento", dataPreferida.toString(), "horaInicio", "14:00:00", "horaFim", "15:00:00");
        int agendamentosAntes = jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId());
        mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(horario)))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(agendamentosAntes);
        mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", dataPreferida.toString(),
                                "horaInicio", "11:30:00", "horaFim", "12:30:00"))))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(agendamentosAntes);

        mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/confirmar", pedidoOutroTenantId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", dataPreferida.toString(),
                                "horaInicio", "09:00:00", "horaFim", "10:00:00"))))
                .andExpect(status().isNotFound());

        String confirmado = mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", dataPreferida.toString(),
                                "horaInicio", "09:00:00", "horaFim", "10:00:00"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("AGENDADO"))
                .andExpect(jsonPath("$.data.dataAgendamento").value(dataPreferida.toString()))
                .andExpect(jsonPath("$.data.horaInicio").value("09:00:00"))
                .andReturn().getResponse().getContentAsString();
        long agendamentoId = json.readTree(confirmado).path("data").path("agendamentoId").asLong();
        assertThat(agendamentoId).isPositive();
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.notificacoes_portal
                WHERE vinculo_id=? AND recurso_tipo='AGENDAMENTO' AND recurso_id=?
                  AND titulo='Agendamento confirmado'
                """, Integer.class, Long.parseLong(oficina.vinculoId()), Long.toString(agendamentoId))).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_lista_espera
                where id=? and empresa_id=? and cliente_id=? and status='AGENDADO' and agendamento_gerado_id=?
                """, Integer.class, pedidoId, oficina.empresaId(), oficina.clienteId(), agendamentoId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_agendamentos
                where id=? and empresa_id=? and cliente_id=? and veiculo_id=? and data_agendamento=?
                  and hora_inicio='09:00' and hora_fim='10:00' and status='AGENDADO'
                  and canal_agendamento='APP' and confirmado_cliente=false and observacoes_internas is null
                """, Integer.class, agendamentoId, oficina.empresaId(), oficina.clienteId(), veiculo,
                java.sql.Date.valueOf(dataPreferida))).isEqualTo(1);
        mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", dataPreferida.toString(),
                                "horaInicio", "09:00:00", "horaFim", "10:00:00"))))
                .andExpect(status().isConflict());

        long pedidoParaRecusar = json.readTree(mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(pedido)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();
        mvc.perform(patch("/v1/agendamentos/solicitacoes-portal/{id}/recusar", pedidoParaRecusar)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RECUSADO"))
                .andExpect(jsonPath("$.data.agendamentoId").doesNotExist());
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_lista_espera
                where id=? and empresa_id=? and status='RECUSADO' and agendamento_gerado_id is null
                """, Integer.class, pedidoParaRecusar, oficina.empresaId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.notificacoes_portal
                WHERE vinculo_id=? AND finalidade='AGENDAMENTO'
                """, Integer.class, Long.parseLong(oficina.vinculoId()))).isEqualTo(2);
        mvc.perform(patch("/v1/agendamentos/solicitacoes-portal/{id}/recusar", pedidoParaRecusar)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()))
                .andExpect(status().isConflict());

        String solicitacoesPortal = mvc.perform(get("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode pedidosPortal = json.readTree(solicitacoesPortal);
        JsonNode pedidoConfirmadoPortal = null;
        for (JsonNode item : pedidosPortal) {
            if (Long.toString(pedidoId).equals(item.path("id").asText())) {
                pedidoConfirmadoPortal = item;
                break;
            }
        }
        assertThat(pedidoConfirmadoPortal).isNotNull();
        assertThat(pedidoConfirmadoPortal.path("status").asText()).isEqualTo("AGENDADO");
        assertThat(pedidoConfirmadoPortal.path("dataAgendamento").asText()).isEqualTo(dataPreferida.toString());
        assertThat(pedidoConfirmadoPortal.path("horaInicio").asText()).isEqualTo("09:00:00");
        mvc.perform(get("/v1/agendamentos/solicitacoes-portal"))
                .andExpect(status().isForbidden());
    }

    @Test
    void portalRefleteConclusaoENaoComparecimentoDaAgendaSemPermitirGravacaoPeloCliente() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD12-STATUS-INTERNO");
        long veiculo = criarVeiculo(oficina, "AGD12S01", "Marca QA", "Veículo status interno");
        var hoje = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo"));
        var dataConcluido = hoje.plusDays(10);
        var dataNaoCompareceu = hoje.plusDays(11);
        var corpoBase = Map.of("veiculoId", veiculo, "servicoDesejado", "Revisão de rotina",
                "periodoPreferido", "MANHA");
        var corpoConcluido = new java.util.HashMap<String, Object>(corpoBase);
        corpoConcluido.put("dataPreferida", dataConcluido.toString());
        long pedidoConcluido = criarPedidoPortal(oficina, json.writeValueAsString(corpoConcluido));
        var corpoNaoCompareceu = new java.util.HashMap<String, Object>(corpoBase);
        corpoNaoCompareceu.put("dataPreferida", dataNaoCompareceu.toString());
        long pedidoNaoCompareceu = criarPedidoPortal(oficina, json.writeValueAsString(corpoNaoCompareceu));
        int solicitacoesAntesTentativaDeEstado = jdbc.queryForObject(
                "select count(*) from public.agd_lista_espera where empresa_id=? and cliente_id=?",
                Integer.class, oficina.empresaId(), oficina.clienteId());
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("veiculoId", veiculo,
                                "servicoDesejado", "Não pode definir estado final",
                                "dataPreferida", hoje.plusDays(12).toString(), "periodoPreferido", "MANHA",
                                "status", "NAO_COMPARECEU"))))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select count(*) from public.agd_lista_espera where empresa_id=? and cliente_id=?",
                Integer.class, oficina.empresaId(), oficina.clienteId())).isEqualTo(solicitacoesAntesTentativaDeEstado);
        long agendamentoConcluido = confirmarPedidoPortal(oficina, pedidoConcluido, dataConcluido,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0));
        long agendamentoNaoCompareceu = confirmarPedidoPortal(oficina, pedidoNaoCompareceu, dataNaoCompareceu,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0));

        mvc.perform(put("/v1/agendamentos/{id}", agendamentoConcluido)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("empresaId", oficina.empresaId(),
                                "clienteId", oficina.clienteId(), "veiculoId", veiculo,
                                "dataAgendamento", dataConcluido.toString(), "horaInicio", "09:00:00",
                                "horaFim", "10:00:00", "status", "NAO_COMPARECEU", "canalAgendamento", "APP"))))
                .andExpect(result -> assertThat(result.getResponse().getStatus()).isIn(401, 403));
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class,
                agendamentoConcluido)).isEqualTo("AGENDADO");

        atualizarStatusAgendamentoInterno(oficina, agendamentoConcluido, veiculo, dataConcluido,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0), "CONCLUIDO");
        atualizarStatusAgendamentoInterno(oficina, agendamentoNaoCompareceu, veiculo, dataNaoCompareceu,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0), "NAO_COMPARECEU");
        PortalLinkAtivo outraOficina = criarVinculoAtivo("AGD12-OUTRA-OFICINA");
        long veiculoOutraOficina = criarVeiculo(outraOficina, "AGD12O01", "Marca QA", "Veículo de outra oficina");
        long historicoOutraOficina = criarAgendamentoPortal(outraOficina, veiculoOutraOficina,
                hoje.plusDays(10), java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0),
                "Histórico que não pode vazar");
        atualizarStatusAgendamentoInterno(outraOficina, historicoOutraOficina, veiculoOutraOficina,
                hoje.plusDays(10), java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0), "CONCLUIDO");

        assertThat(jdbc.queryForObject("select status from public.agd_lista_espera where id=?", String.class, pedidoConcluido))
                .isEqualTo("AGENDADO");
        assertThat(jdbc.queryForObject("select status from public.agd_lista_espera where id=?", String.class, pedidoNaoCompareceu))
                .isEqualTo("AGENDADO");
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, agendamentoConcluido))
                .isEqualTo("CONCLUIDO");
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, agendamentoNaoCompareceu))
                .isEqualTo("NAO_COMPARECEU");
        JsonNode listagemPortal = json.readTree(mvc.perform(get("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(statusPortal(listagemPortal, pedidoConcluido)).isEqualTo("CONCLUIDO");
        assertThat(statusPortal(listagemPortal, pedidoNaoCompareceu)).isEqualTo("NAO_COMPARECEU");

        JsonNode historico = json.readTree(mvc.perform(get("/v1/portal/agendamentos/historico")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(statusPortal(historico, agendamentoConcluido)).isEqualTo("CONCLUIDO");
        assertThat(statusPortal(historico, agendamentoNaoCompareceu)).isEqualTo("NAO_COMPARECEU");
        assertThat(historico.size()).isEqualTo(2);
        assertThat(statusPortal(historico, historicoOutraOficina)).isEqualTo("AUSENTE");
        assertThat(historico.toString()).doesNotContain("observacoesInternas", "problemaRelatado", "atualizadoPor");
        mvc.perform(get("/v1/portal/agendamentos/historico")
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    private long confirmarPedidoPortal(PortalLinkAtivo oficina, long pedidoId,
            java.time.LocalDate data, java.time.LocalTime inicio, java.time.LocalTime fim) throws Exception {
        String resultado = mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", data.toString(),
                                "horaInicio", inicio.toString(), "horaFim", fim.toString()))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(resultado).path("data").path("agendamentoId").asLong();
    }

    private void atualizarStatusAgendamentoInterno(PortalLinkAtivo oficina, long agendamentoId, long veiculoId,
            java.time.LocalDate data, java.time.LocalTime inicio, java.time.LocalTime fim, String status) throws Exception {
        mvc.perform(put("/v1/agendamentos/{id}", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("empresaId", oficina.empresaId(),
                                "clienteId", oficina.clienteId(), "veiculoId", veiculoId,
                                "dataAgendamento", data.toString(), "horaInicio", inicio.toString(),
                                "horaFim", fim.toString(), "status", status, "canalAgendamento", "APP"))))
                .andExpect(status().isOk());
    }

    private String statusPortal(JsonNode listagem, long pedidoId) {
        for (JsonNode item : listagem) {
            if (Long.toString(pedidoId).equals(item.path("id").asText())) return item.path("status").asText();
        }
        return "AUSENTE";
    }

    @Test
    void clienteAceitaSomenteContrapropostaAtualEReservaSoDepoisDoAceite() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD07-ACEITE-CONTRAPROPOSTA");
        PortalLinkAtivo outraOficina = criarVinculoAtivo("AGD07-OUTRA-OFICINA");
        long veiculo = criarVeiculo(oficina, "AGD0701", "Marca QA", "Modelo contraproposta");
        var dataPreferida = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(4);
        var expiraEm = java.time.LocalDateTime.now(java.time.ZoneId.of("America/Sao_Paulo"))
                .plusDays(3).withSecond(0).withNano(0);
        long pedidoId = criarPedidoPortal(oficina, json.writeValueAsString(Map.of(
                "veiculoId", veiculo, "servicoDesejado", "Revisão de freios",
                "dataPreferida", dataPreferida.toString(), "periodoPreferido", "MANHA")));
        int agendamentosAntes = jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId());
        mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento",
                                java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).toString(),
                                "horaInicio", "00:00:00", "horaFim", "00:30:00", "expiraEm", expiraEm.toString()))))
                .andExpect(status().isUnprocessableEntity());
        var prazoJaVencido = java.time.LocalDateTime.now(java.time.ZoneId.of("America/Sao_Paulo")).minusMinutes(1);
        mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", dataPreferida.plusDays(1).toString(),
                                "horaInicio", "08:00:00", "horaFim", "08:05:00", "expiraEm", prazoJaVencido.toString()))))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select status from public.agd_lista_espera where id=?", String.class, pedidoId))
                .isEqualTo("AGUARDANDO");
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(agendamentosAntes);
        var primeiraDataProposta = dataPreferida.plusDays(1);
        String primeiraProposta = mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", primeiraDataProposta.toString(),
                                "horaInicio", "08:00:00", "horaFim", "08:05:00", "expiraEm", expiraEm.toString()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("CONTRAPROPOSTO"))
                .andExpect(jsonPath("$.data.dataContraproposta").value(primeiraDataProposta.toString()))
                .andExpect(jsonPath("$.data.horaInicioContraproposta").value("08:00:00"))
                .andExpect(jsonPath("$.data.horaFimContraproposta").value("08:05:00"))
                .andExpect(jsonPath("$.data.expiraEm").exists())
                .andExpect(jsonPath("$.data.agendamentoId").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        int primeiraVersao = json.readTree(primeiraProposta).path("data").path("versao").asInt();
        assertThat(primeiraVersao).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(agendamentosAntes);

        mvc.perform(get("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.id=='" + pedidoId + "')].status").value("CONTRAPROPOSTO"))
                .andExpect(jsonPath("$[?(@.id=='" + pedidoId + "')].dataContraproposta").value(primeiraDataProposta.toString()))
                .andExpect(jsonPath("$[?(@.id=='" + pedidoId + "')].versao").value(primeiraVersao));

        var segundaDataProposta = dataPreferida.plusDays(2);
        String segundaProposta = mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", segundaDataProposta.toString(),
                                "horaInicio", "15:00:00", "horaFim", "16:00:00", "expiraEm", expiraEm.toString()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.versao").value(2))
                .andReturn().getResponse().getContentAsString();
        int versaoAtual = json.readTree(segundaProposta).path("data").path("versao").asInt();
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes/{id}/aceitar-contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("versaoProposta", primeiraVersao))))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(agendamentosAntes);

        mvc.perform(post("/v1/portal/agendamentos/solicitacoes/{id}/aceitar-contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("versaoProposta", versaoAtual))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("AGENDADO"))
                .andExpect(jsonPath("$.dataAgendamento").value(segundaDataProposta.toString()))
                .andExpect(jsonPath("$.horaInicio").value("15:00:00"));
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_lista_espera w
                join public.agd_agendamentos a on a.id=w.agendamento_gerado_id
                  and a.empresa_id=w.empresa_id and a.cliente_id=w.cliente_id and a.veiculo_id=w.veiculo_id
                where w.id=? and w.empresa_id=? and w.cliente_id=? and w.status='AGENDADO'
                  and a.data_agendamento=? and a.hora_inicio='15:00' and a.hora_fim='16:00'
                  and a.canal_agendamento='APP' and a.confirmado_cliente=true
                """, Integer.class, pedidoId, oficina.empresaId(), oficina.clienteId(),
                java.sql.Date.valueOf(segundaDataProposta))).isEqualTo(1);
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes/{id}/aceitar-contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("versaoProposta", versaoAtual))))
                .andExpect(status().isConflict());
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes/{id}/aceitar-contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("versaoProposta", versaoAtual))))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes/{id}/aceitar-contraproposta", pedidoId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"versaoProposta\":3}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @Timeout(value = 45, unit = TimeUnit.SECONDS)
    void contrapropostaExpiradaNaoCriaReserva() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD08-CONTRAPROPOSTA-EXPIRADA");
        long veiculo = criarVeiculo(oficina, "AGD0801", "Marca QA", "Modelo prazo explícito");
        var zona = java.time.ZoneId.of("America/Sao_Paulo");
        var dataPreferida = java.time.LocalDate.now(zona).plusDays(5);
        long pedidoId = criarPedidoPortal(oficina, json.writeValueAsString(Map.of(
                "veiculoId", veiculo, "servicoDesejado", "Teste de expiração explícita",
                "dataPreferida", dataPreferida.toString(), "periodoPreferido", "MANHA")));
        var expiraEm = java.time.LocalDateTime.now(zona).plusSeconds(3).withNano(0);
        int agendamentosAntes = jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId());

        String proposta = mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", dataPreferida.plusDays(1).toString(),
                                "horaInicio", "14:00:00", "horaFim", "15:00:00", "expiraEm", expiraEm.toString()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.expiraEm").exists())
                .andReturn().getResponse().getContentAsString();
        int versao = json.readTree(proposta).path("data").path("versao").asInt();
        Thread.sleep(3_200);

        mvc.perform(post("/v1/portal/agendamentos/solicitacoes/{id}/aceitar-contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("versaoProposta", versao))))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(agendamentosAntes);
        assertThat(jdbc.queryForObject("select status from public.agd_lista_espera where id=?",
                String.class, pedidoId)).isEqualTo("CONTRAPROPOSTO");
        assertThat(jdbc.queryForObject("select agendamento_gerado_id from public.agd_lista_espera where id=?",
                Long.class, pedidoId)).isNull();

        // Compatibilidade com uma contraproposta legada criada antes da coluna de expiração.
        jdbc.update("update public.agd_lista_espera set contraproposta_expira_em=null where id=?", pedidoId);
        mvc.perform(post("/v1/portal/agendamentos/solicitacoes/{id}/aceitar-contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("versaoProposta", versao))))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(agendamentosAntes);
        assertThat(jdbc.queryForObject("select status from public.agd_lista_espera where id=?", String.class, pedidoId))
                .isEqualTo("CONTRAPROPOSTO");
    }

    @Test
    void duasAceitacoesConcorrentesCriamUmaUnicaReserva() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD09-ACEITE-CONCORRENTE");
        long veiculo = criarVeiculo(oficina, "AGD0901", "Marca QA", "Modelo concorrente");
        var dataPreferida = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(8);
        long pedidoId = criarPedidoPortal(oficina, json.writeValueAsString(Map.of(
                "veiculoId", veiculo, "servicoDesejado", "Agendamento concorrente",
                "dataPreferida", dataPreferida.toString(), "periodoPreferido", "MANHA")));
        var dataProposta = dataPreferida.plusDays(1);
        var expiraEm = java.time.LocalDateTime.now(java.time.ZoneId.of("America/Sao_Paulo"))
                .plusDays(3).withSecond(0).withNano(0);
        mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", dataProposta.toString(),
                                "horaInicio", "08:00:00", "horaFim", "17:00:00", "expiraEm", expiraEm.toString()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.versao").value(1));
        int antes = jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId());

        var prontas = new CountDownLatch(2);
        var iniciar = new CountDownLatch(1);
        var executor = Executors.newFixedThreadPool(2);
        try {
            java.util.concurrent.Callable<Integer> aceite = () -> {
                prontas.countDown();
                if (!iniciar.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Barreira concorrente expirou.");
                return mvc.perform(post("/v1/portal/agendamentos/solicitacoes/{id}/aceitar-contraproposta", pedidoId)
                                .header("Authorization", "Bearer " + oficina.credencial())
                                .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                                .content(json.writeValueAsString(Map.of("versaoProposta", 1))))
                        .andReturn().getResponse().getStatus();
            };
            var primeira = executor.submit(aceite);
            var segunda = executor.submit(aceite);
            assertThat(prontas.await(10, TimeUnit.SECONDS)).isTrue();
            iniciar.countDown();
            assertThat(java.util.List.of(primeira.get(30, TimeUnit.SECONDS), segunda.get(30, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
        } finally {
            iniciar.countDown();
            executor.shutdownNow();
        }
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(antes + 1);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_lista_espera w join public.agd_agendamentos a
                  on a.id=w.agendamento_gerado_id and a.empresa_id=w.empresa_id
                where w.id=? and w.status='AGENDADO' and a.data_agendamento=?
                  and a.hora_inicio='08:00' and a.hora_fim='17:00' and a.confirmado_cliente=true
                """, Integer.class, pedidoId, java.sql.Date.valueOf(dataProposta))).isEqualTo(1);
    }

    @Test
    void pedidoDeCancelamentoPreservaCompromissoAteConfirmacaoDaOficina() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD11-CANCELAMENTO-CONFIRMAR");
        PortalLinkAtivo outraOficina = criarVinculoAtivo("AGD11-CANCELAMENTO-OUTRA-OFICINA");
        long veiculo = criarVeiculo(oficina, "AGD11C01", "Marca QA", "Veículo cancelamento");
        var data = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(5);
        long agendamentoId = criarAgendamentoPortal(oficina, veiculo, data,
                java.time.LocalTime.of(10, 0), java.time.LocalTime.of(11, 0), "Revisão preventiva");
        var pedido = Map.of("observacao", "Não poderei comparecer.");

        String criado = mvc.perform(post("/v1/portal/agendamentos/{id}/cancelamentos", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(pedido)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SOLICITADO"))
                .andExpect(jsonPath("$.agendamentoId").value(Long.toString(agendamentoId)))
                .andExpect(jsonPath("$.observacao").value("Não poderei comparecer."))
                .andReturn().getResponse().getContentAsString();
        long pedidoId = Long.parseLong(json.readTree(criado).path("id").asText());

        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, agendamentoId))
                .isEqualTo("AGENDADO");
        assertThat(jdbc.queryForObject("select status from public.agd_cancelamentos_portal where id=?", String.class, pedidoId))
                .isEqualTo("SOLICITADO");
        mvc.perform(post("/v1/portal/agendamentos/{id}/cancelamentos", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(pedido)))
                .andExpect(status().isConflict());
        mvc.perform(post("/v1/portal/agendamentos/{id}/reagendamentos", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataPreferida", data.plusDays(2).toString(),
                                "horaPreferida", "14:00", "motivo", "Mudar horário"))))
                .andExpect(status().isConflict());
        mvc.perform(get("/v1/portal/agendamentos/cancelamentos")
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.empty()));
        mvc.perform(get("/v1/agendamentos/cancelamentos-portal")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$.data[0].id").value(pedidoId));

        mvc.perform(patch("/v1/agendamentos/cancelamentos-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("CANCELADO"));
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, agendamentoId))
                .isEqualTo("CANCELADO");
        assertThat(jdbc.queryForObject("select status from public.agd_cancelamentos_portal where id=?", String.class, pedidoId))
                .isEqualTo("CANCELADO");
        assertThat(jdbc.queryForObject("select count(*) from public.agd_cancelamentos_portal where id=? and resolvido_em is not null",
                Integer.class, pedidoId)).isEqualTo(1);
        mvc.perform(get("/v1/portal/agendamentos/cancelamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].status").value("CANCELADO"))
                .andExpect(jsonPath("$[0].resolvidoEm").isNotEmpty());
        mvc.perform(patch("/v1/agendamentos/cancelamentos-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()))
                .andExpect(status().isConflict());
    }

    @Test
    void recusaDoCancelamentoMantemCompromissoEPermiteNovoPedido() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD11-CANCELAMENTO-RECUSAR");
        long veiculo = criarVeiculo(oficina, "AGD11C02", "Marca QA", "Veículo cancelamento recusado");
        var data = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(6);
        long agendamentoId = criarAgendamentoPortal(oficina, veiculo, data,
                java.time.LocalTime.of(11, 0), java.time.LocalTime.of(12, 0), "Troca de óleo");
        String criado = mvc.perform(post("/v1/portal/agendamentos/{id}/cancelamentos", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long pedidoId = Long.parseLong(json.readTree(criado).path("id").asText());

        mvc.perform(patch("/v1/agendamentos/cancelamentos-portal/{id}/recusar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("RECUSADO"));
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, agendamentoId))
                .isEqualTo("AGENDADO");
        assertThat(jdbc.queryForObject("select status from public.agd_cancelamentos_portal where id=?", String.class, pedidoId))
                .isEqualTo("RECUSADO");
        mvc.perform(post("/v1/portal/agendamentos/{id}/cancelamentos", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SOLICITADO"));
    }

    @Test
    void pedidoDeCancelamentoConflitaComReagendamentoEmAberto() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD11-CANCELAMENTO-CONFLITO");
        long veiculo = criarVeiculo(oficina, "AGD11C03", "Marca QA", "Veículo conflito agenda");
        var data = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(7);
        long agendamentoId = criarAgendamentoPortal(oficina, veiculo, data,
                java.time.LocalTime.of(13, 0), java.time.LocalTime.of(14, 0), "Diagnóstico");
        mvc.perform(post("/v1/portal/agendamentos/{id}/reagendamentos", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataPreferida", data.plusDays(2).toString(),
                                "horaPreferida", "15:00", "motivo", "Mudança de data"))))
                .andExpect(status().isOk());
        mvc.perform(post("/v1/portal/agendamentos/{id}/cancelamentos", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from public.agd_cancelamentos_portal where agendamento_id=?",
                Integer.class, agendamentoId)).isZero();
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, agendamentoId))
                .isEqualTo("AGENDADO");
    }

    @Test
    void cancelamentoInternoTambemEncerraPedidoPortalPendente() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD11-CANCELAMENTO-INTERNO");
        long veiculo = criarVeiculo(oficina, "AGD11C04", "Marca QA", "Veículo cancelado pela oficina");
        var data = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(8);
        long agendamentoId = criarAgendamentoPortal(oficina, veiculo, data,
                java.time.LocalTime.of(14, 0), java.time.LocalTime.of(15, 0), "Revisão");
        String criado = mvc.perform(post("/v1/portal/agendamentos/{id}/cancelamentos", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long pedidoId = Long.parseLong(json.readTree(criado).path("id").asText());

        mvc.perform(patch("/v1/agendamentos/{id}/cancelamento", agendamentoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, agendamentoId))
                .isEqualTo("CANCELADO");
        assertThat(jdbc.queryForObject("select status from public.agd_cancelamentos_portal where id=?", String.class, pedidoId))
                .isEqualTo("CANCELADO");
        assertThat(jdbc.queryForObject("select count(*) from public.agd_cancelamentos_portal where id=? and resolvido_em is not null",
                Integer.class, pedidoId)).isEqualTo(1);

        long pedidoLegadoId = criarAgendamentoPortal(oficina, veiculo, data.plusDays(1),
                java.time.LocalTime.of(14, 0), java.time.LocalTime.of(15, 0), "Alinhamento");
        String cancelamentoLegado = mvc.perform(post("/v1/portal/agendamentos/{id}/cancelamentos", pedidoLegadoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long cancelamentoLegadoId = Long.parseLong(json.readTree(cancelamentoLegado).path("id").asText());
        mvc.perform(patch("/v1/agendamentos/solicitacoes/{id}/status", pedidoLegadoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("status", "CANCELADO"))))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, pedidoLegadoId))
                .isEqualTo("CANCELADO");
        assertThat(jdbc.queryForObject("select status from public.agd_cancelamentos_portal where id=?", String.class,
                cancelamentoLegadoId)).isEqualTo("CANCELADO");
    }

    @Test
    void pedidoDeReagendamentoPreservaCompromissoEExigeVinculoAtivo() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD10-PEDIDO-PORTAL");
        PortalLinkAtivo outraOficina = criarVinculoAtivo("AGD10-OUTRA-OFICINA");
        long veiculo = criarVeiculo(oficina, "AGD10A01", "Marca QA", "Veículo reagendamento");
        var dataOriginal = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(5);
        var horaOriginal = java.time.LocalTime.of(10, 0);
        long originalId = criarAgendamentoPortal(oficina, veiculo, dataOriginal, horaOriginal,
                java.time.LocalTime.of(11, 0), "Revisão preventiva");
        int totalAntes = jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId());
        var pedido = Map.of("dataPreferida", dataOriginal.plusDays(2).toString(), "horaPreferida", "14:00:00",
                "motivo", "Compromisso pessoal", "observacoes", "Se possível, após o almoço");

        String criado = mvc.perform(post("/v1/portal/agendamentos/{id}/reagendamentos", originalId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(pedido)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SOLICITADO"))
                .andExpect(jsonPath("$.agendamentoOriginalId").value(Long.toString(originalId)))
                .andExpect(jsonPath("$.motivo").value("Compromisso pessoal"))
                .andExpect(jsonPath("$.agendamentoNovoId").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        long reagendamentoId = Long.parseLong(json.readTree(criado).path("id").asText());

        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, originalId))
                .isEqualTo("AGENDADO");
        assertThat(jdbc.queryForObject("select data_agendamento from public.agd_agendamentos where id=?",
                java.sql.Date.class, originalId).toLocalDate()).isEqualTo(dataOriginal);
        assertThat(jdbc.queryForObject("select hora_inicio from public.agd_agendamentos where id=?",
                java.sql.Time.class, originalId).toLocalTime()).isEqualTo(horaOriginal);
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(totalAntes);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_reagendamentos
                where id=? and empresa_id=? and cliente_id=? and veiculo_id=? and conta_portal_id=?
                  and vinculo_portal_id=? and estado_portal='SOLICITADO' and agendamento_novo_id is null
                  and aprovado_cliente=false
                """, Integer.class, reagendamentoId, oficina.empresaId(), oficina.clienteId(), veiculo,
                jdbc.queryForObject("select conta_id from public.vinculos_portal where id=?", Long.class,
                        Long.parseLong(oficina.vinculoId())), Long.parseLong(oficina.vinculoId()))).isEqualTo(1);

        mvc.perform(post("/v1/portal/agendamentos/{id}/reagendamentos", originalId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(pedido)))
                .andExpect(status().isConflict());
        mvc.perform(post("/v1/portal/agendamentos/{id}/reagendamentos", originalId)
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(pedido)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/agendamentos/reagendamentos")
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.empty()));
        mvc.perform(get("/v1/portal/agendamentos/compromissos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(Long.toString(originalId)))
                .andExpect(jsonPath("$[0].reagendamentoEmAberto").value(true));
        mvc.perform(get("/v1/portal/agendamentos/reagendamentos"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void contrapropostaNaoReservaEAceiteConfirmaNovoCompromissoSemPerderAntigoEmFalha() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD10-ACEITE-CONTRAPROPOSTA");
        long veiculo = criarVeiculo(oficina, "AGD10A02", "Marca QA", "Veículo proposta");
        var hoje = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo"));
        var dataOriginal = hoje.plusDays(4);
        var dataPreferida = hoje.plusDays(6);
        var dataEmConflito = hoje.plusDays(8);
        var horaOriginal = java.time.LocalTime.of(9, 0);
        long originalId = criarAgendamentoPortal(oficina, veiculo, dataOriginal, horaOriginal,
                java.time.LocalTime.of(10, 0), "Alinhamento");
        long conflitoId = criarAgendamentoPortal(oficina, veiculo, dataEmConflito,
                java.time.LocalTime.of(14, 0), java.time.LocalTime.of(15, 0), "Reserva de conflito");
        String criado = mvc.perform(post("/v1/portal/agendamentos/{id}/reagendamentos", originalId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataPreferida", dataPreferida.toString(),
                                "horaPreferida", "11:00:00", "motivo", "Preciso ajustar o dia"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long pedidoId = json.readTree(criado).path("id").asLong();
        var expiraEm = java.time.LocalDateTime.now(java.time.ZoneId.of("America/Sao_Paulo"))
                .plusDays(3).withSecond(0).withNano(0);
        var ofertaConflitante = Map.of("dataAgendamento", dataEmConflito.toString(), "horaInicio", "14:00:00",
                "horaFim", "15:00:00", "expiraEm", expiraEm.toString());
        String oferta = mvc.perform(post("/v1/agendamentos/reagendamentos-portal/{id}/contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(ofertaConflitante)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.estado").value("CONTRAPROPOSTO"))
                .andExpect(jsonPath("$.data.agendamentoNovoId").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        int versao = json.readTree(oferta).path("data").path("versao").asInt();
        int totalAntesAceite = jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId());
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, originalId))
                .isEqualTo("AGENDADO");
        assertThat(jdbc.queryForObject("select estado_portal from public.agd_reagendamentos where id=?", String.class, pedidoId))
                .isEqualTo("CONTRAPROPOSTO");

        mvc.perform(post("/v1/portal/agendamentos/reagendamentos/{id}/aceitar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("versaoProposta", versao))))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, originalId))
                .isEqualTo("AGENDADO");
        assertThat(jdbc.queryForObject("select estado_portal from public.agd_reagendamentos where id=?", String.class, pedidoId))
                .isEqualTo("CONTRAPROPOSTO");
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                Integer.class, oficina.empresaId())).isEqualTo(totalAntesAceite);

        var novaData = hoje.plusDays(9);
        var novaExpiracao = java.time.LocalDateTime.now(java.time.ZoneId.of("America/Sao_Paulo"))
                .plusDays(4).withSecond(0).withNano(0);
        String ofertaValida = mvc.perform(post("/v1/agendamentos/reagendamentos-portal/{id}/contraproposta", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", novaData.toString(),
                                "horaInicio", "11:00:00", "horaFim", "12:00:00", "expiraEm", novaExpiracao.toString()))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        int versaoAtual = json.readTree(ofertaValida).path("data").path("versao").asInt();
        String aceito = mvc.perform(post("/v1/portal/agendamentos/reagendamentos/{id}/aceitar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("versaoProposta", versaoAtual))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("AGENDADO"))
                .andReturn().getResponse().getContentAsString();
        long novoId = Long.parseLong(json.readTree(aceito).path("agendamentoNovoId").asText());
        assertThat(novoId).isPositive();
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, originalId))
                .isEqualTo("REAGENDADO");
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_agendamentos
                where id=? and empresa_id=? and cliente_id=? and veiculo_id=? and data_agendamento=?
                  and hora_inicio='11:00' and hora_fim='12:00' and status='AGENDADO' and canal_agendamento='APP'
                """, Integer.class, novoId, oficina.empresaId(), oficina.clienteId(), veiculo,
                java.sql.Date.valueOf(novaData))).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_reagendamentos
                where id=? and estado_portal='AGENDADO' and aprovado_cliente=true and agendamento_novo_id=?
                """, Integer.class, pedidoId, novoId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_agendamentos
                where empresa_id=? and veiculo_id=? and data_agendamento=? and hora_inicio=? and hora_fim=?
                  and status not in ('CANCELADO','REAGENDADO','RECUSADO')
                """, Integer.class, oficina.empresaId(), veiculo, java.sql.Date.valueOf(dataOriginal),
                java.sql.Time.valueOf(horaOriginal), java.sql.Time.valueOf(java.time.LocalTime.of(10, 0)))).isZero();
        assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where id=?", Integer.class,
                conflitoId)).isEqualTo(1);
        mvc.perform(get("/v1/portal/agendamentos/compromissos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(2)))
                .andExpect(jsonPath("$[0].id").value(Long.toString(conflitoId)))
                .andExpect(jsonPath("$[0].reagendamentoEmAberto").value(false))
                .andExpect(jsonPath("$[1].id").value(Long.toString(novoId)))
                .andExpect(jsonPath("$[1].reagendamentoEmAberto").value(false));
    }

    @Test
    void confirmacaoDiretaDoHorarioPedidoCriaCompromissoEEncerraOAnteriorNaMesmaTransacao() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD10-CONFIRMACAO-DIRETA");
        long veiculo = criarVeiculo(oficina, "AGD10A03", "Marca QA", "Veículo confirmação direta");
        var hoje = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo"));
        var dataOriginal = hoje.plusDays(5);
        var dataPreferida = hoje.plusDays(7);
        long originalId = criarAgendamentoPortal(oficina, veiculo, dataOriginal,
                java.time.LocalTime.of(8, 0), java.time.LocalTime.of(9, 0), "Diagnóstico");
        String criado = mvc.perform(post("/v1/portal/agendamentos/{id}/reagendamentos", originalId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataPreferida", dataPreferida.toString(),
                                "horaPreferida", "13:30:00", "motivo", "Mudança de compromisso"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long pedidoId = json.readTree(criado).path("id").asLong();

        String confirmado = mvc.perform(post("/v1/agendamentos/reagendamentos-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("horaFim", "14:30:00"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.estado").value("AGENDADO"))
                .andExpect(jsonPath("$.data.dataContraproposta").value(dataPreferida.toString()))
                .andReturn().getResponse().getContentAsString();
        long novoId = json.readTree(confirmado).path("data").path("agendamentoNovoId").asLong();
        assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, originalId))
                .isEqualTo("REAGENDADO");
        assertThat(jdbc.queryForObject("""
                select count(*) from public.agd_agendamentos
                where id=? and empresa_id=? and cliente_id=? and data_agendamento=?
                  and hora_inicio='13:30' and hora_fim='14:30' and status='AGENDADO'
                """, Integer.class, novoId, oficina.empresaId(), oficina.clienteId(),
                java.sql.Date.valueOf(dataPreferida))).isEqualTo(1);
        mvc.perform(post("/v1/agendamentos/reagendamentos-portal/{id}/confirmar", pedidoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("horaFim", "14:30:00"))))
                .andExpect(status().isConflict());
    }

    @Test
    @Timeout(value = 90, unit = TimeUnit.SECONDS)
    void alterarEmailPortalNaoAlteraEmailDoCadastroComercial() throws Exception {
        PortalLinkAtivo vinculo = criarVinculoAtivo("NOT008-PERFIL");
        String emailComercialAntes = jdbc.queryForObject("""
                SELECT email FROM public.cliente WHERE empresa_id=? AND id=?
                """, String.class, vinculo.empresaId(), vinculo.clienteId());
        assertThat(emailComercialAntes).isEqualTo(vinculo.email());

        String novoEmailPortal = "perfil-not008-" + System.nanoTime() + "@example.invalid";
        mvc.perform(post("/v1/portal/auth/alteracao-email/solicitar")
                        .header("Authorization", "Bearer " + vinculo.credencial())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("novoEmail", novoEmailPortal,
                                "senhaAtual", vinculo.senha()))))
                .andExpect(status().isAccepted());

        long contaId = jdbc.queryForObject("SELECT conta_id FROM vinculos_portal WHERE id=?",
                Long.class, Long.parseLong(vinculo.vinculoId()));
        long tokenId = jdbc.queryForObject("""
                SELECT id FROM tokens_conta_portal WHERE conta_id=? AND finalidade='ALTERACAO_EMAIL'
                ORDER BY id DESC LIMIT 1
                """, Long.class, contaId);
        String idempotencia = portalTokens.hmac("OUTBOX_IDEMPOTENCIA", "ALTERACAO_EMAIL:" + tokenId);
        String payloadCifrado = jdbc.queryForObject("""
                SELECT payload_cifrado FROM outbox_portal WHERE chave_idempotencia=?
                """, String.class, idempotencia);
        String urlConfirmacao = json.readTree(protecao.decifrar(payloadCifrado)).path("url").asText();
        String token = urlConfirmacao.substring(urlConfirmacao.indexOf("#token=") + "#token=".length());
        assertThat(token).isNotBlank();

        mvc.perform(post("/v1/portal/auth/alteracao-email/confirmar")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", token))))
                .andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("SELECT email_normalizado FROM contas_portal WHERE id=?",
                String.class, contaId)).isEqualTo(novoEmailPortal);
        assertThat(jdbc.queryForObject("SELECT email FROM public.cliente WHERE empresa_id=? AND id=?",
                String.class, vinculo.empresaId(), vinculo.clienteId())).isEqualTo(emailComercialAntes);
        String credencialNova = loginPortal(novoEmailPortal, vinculo.senha());
        mvc.perform(get("/v1/portal/oficinas").header("Authorization", "Bearer " + credencialNova))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].estado").value("ATIVO"));
    }

    @Test
    void publicacaoDeOrcamentoGeraNotificacaoPortalEOutboxCifrados() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("NOTIF-ORCAMENTO");
        long veiculo = criarVeiculo(oficina, "NTF0001", "Marca QA", "Modelo orçamento");
        long orcamentoId = criarOrcamento(oficina, veiculo, "Revisão preventiva publicada", true);
        long vinculoId = Long.parseLong(oficina.vinculoId());

        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.notificacoes_portal
                WHERE vinculo_id=? AND finalidade='ORCAMENTO' AND recurso_tipo='ORCAMENTO'
                  AND recurso_id=? AND titulo='Novo orçamento disponível'
                """, Integer.class, vinculoId, Long.toString(orcamentoId))).isEqualTo(1);
        String digest = portalTokens.hmac("OUTBOX_DESTINATARIO", oficina.email());
        String cargaCifrada = jdbc.queryForObject("""
                SELECT payload_cifrado FROM public.outbox_portal
                WHERE tipo_evento='NOTIFICACAO_OPERACIONAL_EMAIL' AND destinatario_digest=?
                """, String.class, digest);
        assertThat(cargaCifrada).doesNotContain(oficina.email());
        assertThat(protecao.decifrar(cargaCifrada)).contains("Novo orçamento disponível")
                .contains(Long.toString(orcamentoId));
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.propostas_orcamento_revisoes r
                JOIN public.propostas_orcamento_documentos d ON d.revisao_id=r.id
                WHERE r.proposta_id=? AND d.tipo='ORCAMENTO_PUBLICADO'
                """, Integer.class, orcamentoId)).isEqualTo(1);
    }

    @Test
    void notificacoesOperacionaisRespeitamCanaisIdempotenciaERevogacaoPorVinculo() throws Exception {
        PortalLinkAtivo oficinaA = criarVinculoAtivo("NOTIF-A");
        long contaId = jdbc.queryForObject("SELECT conta_id FROM public.vinculos_portal WHERE id=?",
                Long.class, Long.parseLong(oficinaA.vinculoId()));

        long empresaB = empresa("NOTIF-B");
        long clienteB = cliente(empresaB, oficinaA.email());
        String adminB = login(empresaB, "admin-notif-b-" + empresaB + "@example.invalid", "ADMIN");
        String vinculoB = emitirConvite(adminB, empresaB, clienteB, oficinaA.email());
        mvc.perform(post("/v1/portal/convites/aceitar")
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", tokenOutbox(Long.parseLong(vinculoB))))))
                .andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM public.vinculos_portal WHERE conta_id=? AND estado='ATIVO'",
                Integer.class, contaId)).isEqualTo(2);

        notificacoes.registrarEventoOperacional(oficinaA.empresaId(), oficinaA.clienteId(), "AGENDAMENTO",
                "NOTIF_A_INICIAL", "Agendamento confirmado", "A oficina confirmou seu agendamento.",
                "AGENDAMENTO", "1001");
        notificacoes.registrarEventoOperacional(empresaB, clienteB, "AGENDAMENTO",
                "NOTIF_B_INICIAL", "Agendamento atualizado", "A oficina atualizou seu agendamento.",
                "AGENDAMENTO", "2001");
        String notificacaoA = jdbc.queryForObject("""
                SELECT id::text FROM public.notificacoes_portal WHERE vinculo_id=?
                """, String.class, Long.parseLong(oficinaA.vinculoId()));
        String notificacaoB = jdbc.queryForObject("""
                SELECT id::text FROM public.notificacoes_portal WHERE vinculo_id=?
                """, String.class, Long.parseLong(vinculoB));

        jdbc.update("""
                INSERT INTO public.preferencias_portal (conta_id, finalidade, canal, habilitada, versao)
                SELECT ?, finalidade, canal, true, 1
                FROM (VALUES ('AGENDAMENTO'), ('ORCAMENTO'), ('SERVICO'), ('RETIRADA'), ('MANUTENCAO')) f(finalidade)
                CROSS JOIN (VALUES ('PORTAL'), ('EMAIL')) c(canal)
                """, contaId);

        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=false
                WHERE conta_id=? AND finalidade='AGENDAMENTO' AND canal='PORTAL'
                """, contaId);
        notificacoes.registrarEventoOperacional(oficinaA.empresaId(), oficinaA.clienteId(), "AGENDAMENTO",
                "NOTIF_A_EMAIL_ONLY", "Nova contraproposta", "A oficina enviou outra opção de horário.",
                "AGENDAMENTO", "1002");
        notificacoes.registrarEventoOperacional(oficinaA.empresaId(), oficinaA.clienteId(), "AGENDAMENTO",
                "NOTIF_A_EMAIL_ONLY", "Nova contraproposta", "A oficina enviou outra opção de horário.",
                "AGENDAMENTO", "1002");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM public.notificacoes_portal WHERE vinculo_id=?",
                Integer.class, Long.parseLong(oficinaA.vinculoId()))).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.outbox_portal WHERE tipo_evento='NOTIFICACAO_OPERACIONAL_EMAIL'
                  AND destinatario_digest=?
                """, Integer.class, portalTokens.hmac("OUTBOX_DESTINATARIO", oficinaA.email()))).isEqualTo(3);

        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=true
                WHERE conta_id=? AND finalidade='AGENDAMENTO' AND canal='PORTAL'
                """, contaId);
        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=false
                WHERE conta_id=? AND finalidade='AGENDAMENTO' AND canal='EMAIL'
                """, contaId);
        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=false
                WHERE conta_id=? AND finalidade='SERVICO' AND canal='EMAIL'
                """, contaId);
        notificacoes.registrarEventoOperacional(oficinaA.empresaId(), oficinaA.clienteId(), "SERVICO",
                "NOTIF_A_PORTAL_ONLY", "Serviço em andamento", "A oficina iniciou o serviço do veículo.",
                "SERVICO", "3001");
        jdbc.update("""
                UPDATE public.preferencias_portal SET habilitada=false
                WHERE conta_id=? AND finalidade='SERVICO' AND canal='PORTAL'
                """, contaId);
        notificacoes.registrarEventoOperacional(oficinaA.empresaId(), oficinaA.clienteId(), "SERVICO",
                "NOTIF_A_DISABLED", "Atualização sem envio", "Os dois canais estão desabilitados.",
                "SERVICO", "3002");

        mvc.perform(get("/v1/portal/notificacoes").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("lida", "false"))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.total").value(2)).andExpect(jsonPath("$.items.length()").value(2));
        String primeiraPaginaId = json.readTree(mvc.perform(get("/v1/portal/notificacoes")
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("page", "0").param("size", "1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(1)).andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items.length()").value(1)).andReturn().getResponse().getContentAsString())
                .path("items").get(0).path("id").asText();
        String segundaPaginaId = json.readTree(mvc.perform(get("/v1/portal/notificacoes")
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("page", "1").param("size", "1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(1)).andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items.length()").value(1)).andReturn().getResponse().getContentAsString())
                .path("items").get(0).path("id").asText();
        assertThat(primeiraPaginaId).isNotEqualTo(segundaPaginaId);
        mvc.perform(get("/v1/portal/notificacoes").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", vinculoB))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].id").value(notificacaoB));
        mvc.perform(post("/v1/portal/notificacoes/{id}/ler", notificacaoA)
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", vinculoB))
                .andExpect(status().isNotFound());

        mvc.perform(post("/v1/portal/notificacoes/{id}/ler", notificacaoA)
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isNoContent());
        mvc.perform(post("/v1/portal/notificacoes/{id}/ler", notificacaoA)
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/v1/portal/notificacoes").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()).param("lida", "true"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].lida").value(true));

        jdbc.update("""
                UPDATE public.vinculos_portal SET estado='REVOGADO', revogado_em=CURRENT_TIMESTAMP,
                    motivo_revogacao='Revogação sintética para teste de isolamento', versao=versao+1
                WHERE id=?
                """, Long.parseLong(oficinaA.vinculoId()));
        mvc.perform(get("/v1/portal/notificacoes").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/portal/notificacoes").header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", vinculoB))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1));
        mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + oficinaA.credencial()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.oficinas.length()").value(1))
                .andExpect(jsonPath("$.oficinas[0].vinculoId").value(vinculoB));

        assertThat(jdbc.queryForObject("SELECT count(*) FROM public.notificacoes_portal WHERE vinculo_id=?",
                Integer.class, Long.parseLong(oficinaA.vinculoId()))).isEqualTo(2);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.outbox_portal
                WHERE tipo_evento='NOTIFICACAO_OPERACIONAL_EMAIL'
                  AND estado='PENDENTE' AND payload_cifrado LIKE ?
                """, Integer.class, "%" + oficinaA.email() + "%")).isZero();
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    @EnabledIfSystemProperty(named = "portal.playwright.enabled", matches = "true")
    void playwrightDialogChecklistPublicoMantemFocoDeTeclado() throws Exception {
        PortalLinkAtivo conta = criarVinculoAtivo("PW-DIALOG");
        long veiculoId = criarVeiculo(conta, "PWDLG01", "Marca QA", "Modelo Acessibilidade");
        long checklistId = jdbc.queryForObject("""
                insert into public.checklist
                    (id_empresa, ds_checklist, versao, tipo_veiculo, exibir_valores_compartilhamento)
                values (?, 'Checklist sintético de acessibilidade', 1, 'CARRO', false)
                returning id
                """, Long.class, conta.empresaId());
        String tokenCompartilhamento = java.util.UUID.randomUUID().toString();
        long inspecaoId = jdbc.queryForObject("""
                insert into public.inspecoes_veiculos
                    (empresa_id, veiculo_id, checklist_id, nome_checklist_snapshot, versao_template,
                     origem, status, prioridade, inspetor, visibilidade, token_compartilhamento,
                     token_expira_em)
                values (?, ?, ?, 'Checklist sintético de acessibilidade', 1,
                        'VEICULO', 'PENDENTE', 'NORMAL', 'Teste DEV', 'CLIENTE_APOS_REVISAO',
                        ?::uuid, current_timestamp + interval '24 hours')
                returning id
                """, Long.class, conta.empresaId(), veiculoId, checklistId, tokenCompartilhamento);

        Path repositorio = Path.of("").toAbsolutePath().normalize();
        if (!Files.exists(repositorio.resolve("PortalCliente"))) repositorio = repositorio.getParent();
        Path portal = repositorio.resolve("PortalCliente");
        Path frontend = repositorio.resolve("FrontEnd");
        Path executor = frontend.resolve("playwright/portal-accessible-dialog-smoke.cjs");
        Path screenshot = repositorio.resolve(
                "qa/homologacao/14-portal-cliente/evidencias/ui/portal-checklist-dialog-foco-390.png");
        assertThat(Files.isRegularFile(executor)).isTrue();

        int frontendPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            frontendPort = socket.getLocalPort();
        }
        Path log = Files.createTempFile("portal-dialog-e2e-", ".log");
        String nextBin = portal.resolve("node_modules/next/dist/bin/next").toString();
        ProcessBuilder serverBuilder = new ProcessBuilder("node", nextBin, "start", "--hostname", "127.0.0.1",
                "--port", Integer.toString(frontendPort))
                .directory(portal.toFile()).redirectErrorStream(true).redirectOutput(log.toFile());
        serverBuilder.environment().put("PORTAL_BACKEND_URL", "http://127.0.0.1:" + serverPort);
        serverBuilder.environment().put("PORTAL_SHARED_CHECKLIST_ENDPOINT",
                "/v1/checklists/inspecoes/publico/{token}");
        serverBuilder.environment().put("PORTAL_SHARED_CHECKLIST_REPLY_ENDPOINT",
                "/v1/checklists/inspecoes/publico/{token}/resposta");
        serverBuilder.environment().put("NEXT_TELEMETRY_DISABLED", "1");
        serverBuilder.environment().put("PORTAL_E2E_LOCAL_HTTP", "true");
        Process portalServer = serverBuilder.start();
        try {
            aguardarPortalPronto(portalServer, frontendPort, log);
            ProcessBuilder playwrightBuilder = new ProcessBuilder("node", executor.toString())
                    .directory(frontend.toFile()).redirectErrorStream(true)
                    .redirectOutput(ProcessBuilder.Redirect.appendTo(log.toFile()));
            playwrightBuilder.environment().put("PORTAL_E2E_BASE_URL", "http://127.0.0.1:" + frontendPort);
            playwrightBuilder.environment().put("PORTAL_E2E_CHECKLIST_TOKEN", tokenCompartilhamento);
            playwrightBuilder.environment().put("PORTAL_E2E_DIALOG_SCREENSHOT", screenshot.toString());
            playwrightBuilder.environment().put("PLAYWRIGHT_CHROMIUM_EXECUTABLE",
                    System.getenv().getOrDefault("CHROME_BIN", "/usr/bin/chromium"));
            Process playwright = playwrightBuilder.start();
            if (!playwright.waitFor(90, TimeUnit.SECONDS)) {
                playwright.destroyForcibly();
                throw new AssertionError("Playwright do diálogo do checklist não terminou em 90 segundos.");
            }
            String playwrightLog = Files.readString(log);
            assertThat(playwright.exitValue()).as("saída do Playwright: " + playwrightLog).isZero();
            assertThat(Files.isRegularFile(screenshot)).isTrue();
            assertThat(jdbc.queryForObject("select status from public.inspecoes_veiculos where id=?",
                    String.class, inspecaoId)).isEqualTo("PENDENTE");
            assertThat(jdbc.queryForObject("select resposta_cliente from public.inspecoes_veiculos where id=?",
                    String.class, inspecaoId)).isNull();
            assertThat(jdbc.queryForObject("select token_compartilhamento::text from public.inspecoes_veiculos where id=?",
                    String.class, inspecaoId)).isEqualTo(tokenCompartilhamento);
            Files.deleteIfExists(log);
        } finally {
            portalServer.destroy();
            if (!portalServer.waitFor(10, TimeUnit.SECONDS)) portalServer.destroyForcibly();
            if (portalServer.isAlive()) portalServer.destroyForcibly();
            if (Files.exists(log) && Files.size(log) > 0) {
                System.err.println("Log temporário do diálogo Portal preservado para diagnóstico: " + log);
            }
        }
    }

    @Test
    @Timeout(value = 300, unit = TimeUnit.SECONDS)
    @EnabledIfSystemProperty(named = "portal.playwright.enabled", matches = "true")
    void playwrightClienteSolicitaReagendamentoECancelamentoComBackendReal() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD10-PLAYWRIGHT");
        long veiculo = criarVeiculo(oficina, "AGD10PW1", "Marca QA", "Veículo Playwright");
        var hoje = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo"));
        var dataOriginal = hoje.plusDays(4);
        var dataPreferida = hoje.plusDays(6);
        var dataProposta = hoje.plusDays(8);
        long originalId = criarAgendamentoPortal(oficina, veiculo, dataOriginal,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0), "Revisão agendada");
        long cancelamentoAgendamentoId = criarAgendamentoPortal(oficina, veiculo, dataOriginal.plusDays(2),
                java.time.LocalTime.of(11, 0), java.time.LocalTime.of(12, 0), "Alinhamento agendado");
        var dataConcluido = hoje.plusDays(10);
        var dataNaoCompareceu = hoje.plusDays(11);
        long agendamentoConcluido = criarAgendamentoPortal(oficina, veiculo, dataConcluido,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0), "Revisão concluída pela oficina");
        long agendamentoNaoCompareceu = criarAgendamentoPortal(oficina, veiculo, dataNaoCompareceu,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0), "Atendimento sem comparecimento");
        atualizarStatusAgendamentoInterno(oficina, agendamentoConcluido, veiculo, dataConcluido,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0), "CONCLUIDO");
        atualizarStatusAgendamentoInterno(oficina, agendamentoNaoCompareceu, veiculo, dataNaoCompareceu,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(10, 0), "NAO_COMPARECEU");

        Path repositorio = Path.of("").toAbsolutePath().normalize();
        if (!Files.exists(repositorio.resolve("PortalCliente"))) repositorio = repositorio.getParent();
        Path portal = repositorio.resolve("PortalCliente");
        Path frontend = repositorio.resolve("FrontEnd");
        Path executor = frontend.resolve("playwright/portal-agendamento-reagendamento-smoke.cjs");
        Path screenshot = repositorio.resolve(
                "qa/homologacao/14-portal-cliente/evidencias/ui/portal-agendamento-reagendamento-real.png");
        Files.createDirectories(screenshot.getParent());

        int frontendPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            frontendPort = socket.getLocalPort();
        }
        Path log = Files.createTempFile("portal-agendamento-reagendamento-e2e-", ".log");
        String nextBin = portal.resolve("node_modules/next/dist/bin/next").toString();
        ProcessBuilder buildBuilder = new ProcessBuilder("node", nextBin, "build")
                .directory(portal.toFile()).redirectErrorStream(true).redirectOutput(log.toFile());
        buildBuilder.environment().put("NEXT_TELEMETRY_DISABLED", "1");
        buildBuilder.environment().put("PORTAL_E2E_ISOLATED_BUILD", "true");
        Process build = buildBuilder.start();
        if (!build.waitFor(180, TimeUnit.SECONDS)) {
            build.destroyForcibly();
            throw new AssertionError("Build isolado do Portal não terminou em 180 segundos.");
        }
        if (build.exitValue() != 0) throw new AssertionError("Build isolado do Portal falhou: " + Files.readString(log));

        ProcessBuilder serverBuilder = new ProcessBuilder("node", nextBin, "start", "--hostname", "127.0.0.1",
                "--port", Integer.toString(frontendPort)).directory(portal.toFile())
                .redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.appendTo(log.toFile()));
        serverBuilder.environment().put("PORTAL_BACKEND_URL", "http://127.0.0.1:" + serverPort);
        serverBuilder.environment().put("NEXT_TELEMETRY_DISABLED", "1");
        serverBuilder.environment().put("PORTAL_E2E_ISOLATED_BUILD", "true");
        serverBuilder.environment().put("PORTAL_E2E_LOCAL_HTTP", "true");
        Process portalServer = serverBuilder.start();
        try {
            aguardarPortalPronto(portalServer, frontendPort, log);
            ProcessBuilder playwrightBuilder = new ProcessBuilder("node", executor.toString())
                    .directory(frontend.toFile()).redirectErrorStream(true)
                    .redirectOutput(ProcessBuilder.Redirect.appendTo(log.toFile()));
            playwrightBuilder.environment().put("PORTAL_E2E_BASE_URL", "http://127.0.0.1:" + frontendPort);
            playwrightBuilder.environment().put("PORTAL_E2E_BACKEND_URL", "http://127.0.0.1:" + serverPort);
            playwrightBuilder.environment().put("PORTAL_E2E_SCREENSHOT", screenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_EMAIL", oficina.email());
            playwrightBuilder.environment().put("PORTAL_E2E_PASSWORD", oficina.senha());
            playwrightBuilder.environment().put("PORTAL_E2E_VINCULO_ID", oficina.vinculoId());
            playwrightBuilder.environment().put("PORTAL_E2E_APPOINTMENT_ID", Long.toString(originalId));
            playwrightBuilder.environment().put("PORTAL_E2E_CANCEL_APPOINTMENT_ID", Long.toString(cancelamentoAgendamentoId));
            playwrightBuilder.environment().put("PORTAL_E2E_COMPLETED_APPOINTMENT_ID", Long.toString(agendamentoConcluido));
            playwrightBuilder.environment().put("PORTAL_E2E_NO_SHOW_APPOINTMENT_ID", Long.toString(agendamentoNaoCompareceu));
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_CREDENTIAL", oficina.adminInterno());
            playwrightBuilder.environment().put("PORTAL_E2E_TENANT_ID", Long.toString(oficina.empresaId()));
            playwrightBuilder.environment().put("PORTAL_E2E_PREFERRED_DATE", dataPreferida.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PROPOSED_DATE", dataProposta.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_EXPIRES_AT", java.time.LocalDateTime.now(
                    java.time.ZoneId.of("America/Sao_Paulo")).plusDays(3).withSecond(0).withNano(0).toString());
            Process playwright = playwrightBuilder.start();
            if (!playwright.waitFor(90, TimeUnit.SECONDS)) {
                playwright.destroyForcibly();
                throw new AssertionError("Playwright do reagendamento não terminou em 90 segundos: " + Files.readString(log));
            }
            assertThat(playwright.exitValue()).as("Playwright Portal reagendamento: " + Files.readString(log)).isZero();
            assertThat(Files.exists(screenshot)).isTrue();

            Long pedidoId = jdbc.queryForObject("select id from public.agd_reagendamentos where agendamento_original_id=?",
                    Long.class, originalId);
            Long novoAgendamentoId = jdbc.queryForObject(
                    "select agendamento_novo_id from public.agd_reagendamentos where id=?", Long.class, pedidoId);
            assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?", String.class, originalId))
                    .isEqualTo("REAGENDADO");
            assertThat(jdbc.queryForObject("select estado_portal from public.agd_reagendamentos where id=?",
                    String.class, pedidoId)).isEqualTo("AGENDADO");
            assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where id=? and status='AGENDADO'",
                    Integer.class, novoAgendamentoId)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?",
                    String.class, cancelamentoAgendamentoId)).isEqualTo("CANCELADO");
            assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?",
                    String.class, agendamentoConcluido)).isEqualTo("CONCLUIDO");
            assertThat(jdbc.queryForObject("select status from public.agd_agendamentos where id=?",
                    String.class, agendamentoNaoCompareceu)).isEqualTo("NAO_COMPARECEU");
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.agd_cancelamentos_portal
                    where agendamento_id=? and empresa_id=? and cliente_id=? and vinculo_portal_id=?
                      and status='CANCELADO' and resolvido_em is not null
                    """, Integer.class, cancelamentoAgendamentoId, oficina.empresaId(), oficina.clienteId(),
                    Long.parseLong(oficina.vinculoId()))).isEqualTo(1);
        } finally {
            portalServer.destroy();
            if (!portalServer.waitFor(5, TimeUnit.SECONDS)) portalServer.destroyForcibly();
            Files.deleteIfExists(log);
        }
    }

    @Test
    @Timeout(value = 360, unit = TimeUnit.SECONDS)
    @EnabledIfSystemProperty(named = "portal.playwright.enabled", matches = "true")
    void playwrightEquipeConfirmaERecusaPedidosPortalNaAgendaInterna() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("AGD05-PLAYWRIGHT-OFICINA");
        long veiculo = criarVeiculo(oficina, "AGD05PW1", "Marca QA", "Modelo Playwright");
        var dataPreferida = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(7);
        String corpo = json.writeValueAsString(Map.of("veiculoId", veiculo,
                "servicoDesejado", "Revisão integrada pelo Portal", "dataPreferida", dataPreferida.toString(),
                "periodoPreferido", "MANHA", "observacoes", "Teste de integração visual"));
        long pedidoConfirmar = criarPedidoPortal(oficina, corpo);
        long pedidoRecusar = criarPedidoPortal(oficina, corpo);
        long pedidoContrapropor = criarPedidoPortal(oficina, corpo);
        var dataContraproposta = dataPreferida.plusDays(2);
        var expiraEmContraproposta = java.time.LocalDateTime.now(java.time.ZoneId.of("America/Sao_Paulo"))
                .plusDays(3).withSecond(0).withNano(0);

        String emailInterno = "admin-agd05-playwright-oficina-" + oficina.empresaId() + "@example.invalid";
        Long usuarioInternoId = jdbc.queryForObject(
                "select id from public.usuarios where empresa_id=? and lower(email)=lower(?)",
                Long.class, oficina.empresaId(), emailInterno);
        jdbc.update("""
                insert into public.funcionarios
                    (empresa_id,usuario_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,?,'Funcionário interno QA Agenda',current_date,'ATIVO',now(),0)
                """, oficina.empresaId(), usuarioInternoId, "AGD5" + oficina.empresaId());

        Path diretorio = Path.of("").toAbsolutePath().normalize();
        Path repositorio = Files.exists(diretorio.resolve("FrontEnd")) ? diretorio : diretorio.getParent();
        Path frontend = repositorio.resolve("FrontEnd");
        Path executor = frontend.resolve("playwright/portal-agenda-office-smoke.cjs");
        Path screenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-agenda-oficina-contraproposta-real.png");
        Path playwrightLog = repositorio.resolve(".dev/portal-agenda-office-playwright.log");
        Files.createDirectories(screenshot.getParent());
        Files.createDirectories(playwrightLog.getParent());

        int frontendPort = -1;
        for (int candidato : List.of(4200, 4201, 3000, 3001, 3002, 5173, 5174)) {
            try (ServerSocket socket = new ServerSocket()) {
                socket.setReuseAddress(false);
                socket.bind(new InetSocketAddress("127.0.0.1", candidato));
                frontendPort = candidato;
                break;
            } catch (java.io.IOException portaOcupada) {
                // Tenta outra porta local já permitida pela configuração CORS DEV.
            }
        }
        assertThat(frontendPort).as("Uma porta local permitida por CORS deve estar livre").isPositive();
        Path proxyConfig = Files.createTempFile("neritech-agenda-proxy-", ".json");
        Path frontendLog = Files.createTempFile("neritech-agenda-frontend-", ".log");
        Map<String, Object> route = Map.of("target", "http://127.0.0.1:" + serverPort,
                "secure", false, "changeOrigin", true, "pathRewrite", Map.of("^/api", ""), "logLevel", "warn");
        Files.writeString(proxyConfig, json.writeValueAsString(Map.of("/api/**", route)));

        Process frontendServer = null;
        try {
            frontendServer = new ProcessBuilder("./node_modules/.bin/ng", "serve", "--host", "127.0.0.1",
                    "--port", Integer.toString(frontendPort), "--configuration", "development",
                    "--proxy-config", proxyConfig.toString())
                    .directory(frontend.toFile()).redirectErrorStream(true).redirectOutput(frontendLog.toFile())
                    .start();
            // The first Angular compilation on a cold executor takes about 50 seconds.
            // Probe the listening socket here; Playwright verifies the actual route and
            // an HTTP client request can hang on some CI hosts despite Angular being ready.
            long deadline = System.nanoTime() + Duration.ofSeconds(240).toNanos();
            boolean ready = false;
            while (System.nanoTime() < deadline && frontendServer.isAlive()) {
                try (Socket socket = new Socket()) {
                    socket.connect(new InetSocketAddress("127.0.0.1", frontendPort), 1_000);
                    ready = true;
                    break;
                } catch (Exception unavailable) {
                    // Bounded health polling lets Angular finish its first compilation.
                }
                Thread.sleep(250);
            }
            String frontendStartupLog = Files.exists(frontendLog) ? Files.readString(frontendLog) : "<log ausente>";
            assertThat(ready).as("Angular deve responder em /auth/login; log de inicialização:\n%s", frontendStartupLog).isTrue();

            ProcessBuilder browserBuilder = new ProcessBuilder("node", executor.toString())
                    .directory(frontend.toFile()).redirectErrorStream(true).redirectOutput(playwrightLog.toFile());
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_BASE_URL", "http://127.0.0.1:" + frontendPort);
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_EMAIL", emailInterno);
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_PASSWORD", "senha interna segura");
            browserBuilder.environment().put("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH",
                    System.getenv().getOrDefault("CHROME_BIN", "/usr/bin/chromium"));
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_CONFIRM_ID", Long.toString(pedidoConfirmar));
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_REFUSE_ID", Long.toString(pedidoRecusar));
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_ID", Long.toString(pedidoContrapropor));
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_DATE", dataContraproposta.toString());
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_EXPIRA_EM", expiraEmContraproposta.toString());
            browserBuilder.environment().put("PORTAL_AGENDA_OFFICE_SCREENSHOT", screenshot.toString());
            Process browser = browserBuilder.start();
            boolean finished = browser.waitFor(120, TimeUnit.SECONDS);
            if (!finished) {
                browser.destroyForcibly();
                assertThat(finished).as("Playwright deve finalizar em até dois minutos").isTrue();
            }
            String log = Files.exists(playwrightLog) ? Files.readString(playwrightLog) : "";
            assertThat(browser.exitValue()).as("Playwright: %s", log).isZero();

            assertThat(jdbc.queryForObject("""
                    select count(*) from public.agd_lista_espera w
                    join public.agd_agendamentos a on a.id=w.agendamento_gerado_id
                     and a.empresa_id=w.empresa_id and a.cliente_id=w.cliente_id and a.veiculo_id=w.veiculo_id
                    where w.id=? and w.empresa_id=? and w.cliente_id=? and w.status='AGENDADO'
                      and a.data_agendamento=? and a.hora_inicio='09:00' and a.hora_fim='10:00'
                      and a.canal_agendamento='APP' and a.confirmado_cliente=false
                    """, Integer.class, pedidoConfirmar, oficina.empresaId(), oficina.clienteId(),
                    java.sql.Date.valueOf(dataPreferida))).isEqualTo(1);
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.agd_lista_espera
                    where id=? and empresa_id=? and cliente_id=? and status='RECUSADO'
                      and agendamento_gerado_id is null
                    """, Integer.class, pedidoRecusar, oficina.empresaId(), oficina.clienteId())).isEqualTo(1);
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.agd_lista_espera
                    where id=? and empresa_id=? and cliente_id=? and status='CONTRAPROPOSTO'
                      and data_contraproposta=? and hora_inicio_contraproposta='14:00'
                      and hora_fim_contraproposta='15:00' and agendamento_gerado_id is null and versao=1
                    """, Integer.class, pedidoContrapropor, oficina.empresaId(), oficina.clienteId(),
                    java.sql.Date.valueOf(dataContraproposta))).isEqualTo(1);
            assertThat(Files.size(screenshot)).isPositive();
        } finally {
            if (frontendServer != null && frontendServer.isAlive()) {
                frontendServer.destroy();
                if (!frontendServer.waitFor(5, TimeUnit.SECONDS)) frontendServer.destroyForcibly();
            }
            Files.deleteIfExists(proxyConfig);
            Files.deleteIfExists(frontendLog);
        }
    }

    private long criarPedidoPortal(PortalLinkAtivo oficina, String corpo) throws Exception {
        String resposta = mvc.perform(post("/v1/portal/agendamentos/solicitacoes")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(resposta).path("id").asLong();
    }

    @Test
    void comprovanteEntregaPdfExigeEventoDeSaidaRealEVinculoAoVeiculo() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT30-COMPROVANTE-ENTREGA");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT3001", "Marca Entrega", "Modelo Entrega");
        long outroVeiculoId = criarVeiculo(oficina, "PAT3002", "Marca Outro", "Modelo Outro");
        long statusPronto = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long ordemId = criarOsComStatus(oficina, veiculoId, "PAT30-" + oficina.empresaId(), statusPronto);
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA comprovante de entrega',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficina.empresaId(), "PAT30" + oficina.empresaId());
        LocalDateTime previsaoFutura = LocalDateTime.now().plusDays(19).withNano(0);
        long atividadeId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,ordem_servico_id,
                     data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,?,current_timestamp,?,'ATIVA') returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId,
                statusPronto, ordemId, previsaoFutura);

        mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_eventos where empresa_id=? and atividade_id=? and tipo='ENTREGUE'",
                Integer.class, oficina.empresaId(), atividadeId)).isZero();
        mvc.perform(get("/v1/portal/veiculos/{id}/entregas", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.entregas", org.hamcrest.Matchers.hasSize(0)));

        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        long eventoId = jdbc.queryForObject("""
                select id from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='ENTREGUE'
                """, Long.class, oficina.empresaId(), atividadeId);
        LocalDateTime entregueEm = jdbc.queryForObject("""
                select data_cadastro from public.patio_atividade_eventos
                where empresa_id=? and id=? and tipo='ENTREGUE'
                """, LocalDateTime.class, oficina.empresaId(), eventoId);
        assertThat(jdbc.queryForObject("""
                select a.saida_real=os.data_entrega and a.saida_real=e.data_cadastro
                from public.patio_atividades a
                join public.ordens_servico os on os.id=a.ordem_servico_id and os.empresa_id=a.empresa_id
                join public.patio_atividade_eventos e on e.atividade_id=a.id and e.empresa_id=a.empresa_id
                    and e.tipo='ENTREGUE'
                where a.empresa_id=? and a.id=?
                """, Boolean.class, oficina.empresaId(), atividadeId)).isTrue();

        var respostaEntregas = mvc.perform(get("/v1/portal/veiculos/{id}/entregas", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.entregas", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$.entregas[0].id").value(Long.toString(eventoId)))
                .andReturn();
        LocalDateTime entregueEmApi = LocalDateTime.parse(json.readTree(
                respostaEntregas.getResponse().getContentAsString()).path("entregas").path(0)
                .path("entregueEm").asText());
        assertThat(entregueEmApi).isEqualTo(entregueEm);
        PortalLinkAtivo outraOficina = criarVinculoAtivo("OUTRO-PAT31-JASPER");
        String canarioEmpresaAlheia = "CTPAT31_EMPRESA_ALHEIA_" + outraOficina.empresaId();
        String canarioVeiculoAlheio = "CTPAT31_VEICULO_ALHEIO_" + outraOficina.empresaId();
        jdbc.update("update public.empresa set nome_fantasia=?,razao_social=? where id=?",
                canarioEmpresaAlheia, canarioEmpresaAlheia, outraOficina.empresaId());
        criarVeiculo(outraOficina, "PAT31OUT", canarioVeiculoAlheio, "Modelo de outra empresa");
        var respostaPdf = mvc.perform(get("/v1/portal/veiculos/{veiculoId}/entregas/{eventoId}/comprovante.pdf",
                        veiculoId, eventoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString(Long.toString(eventoId))))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andReturn();
        byte[] pdf = respostaPdf.getResponse().getContentAsByteArray();
        assertThat(new String(pdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");
        PdfReader leitor = new PdfReader(pdf);
        String texto;
        try {
            texto = new PdfTextExtractor(leitor).getTextFromPage(1);
        } finally {
            leitor.close();
        }
        DateTimeFormatter formatoComprovante = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
        assertThat(texto).contains("NERITECH AUTO", "SAÍDA FÍSICA REGISTRADA EM",
                "Documento emitido a partir do evento físico de entrega registrado pela oficina.",
                "Oficina", "PAT3001", "Marca Entrega Modelo Entrega",
                formatoComprovante.format(entregueEm), Long.toString(eventoId));
        assertThat(texto).doesNotContain(previsaoFutura.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")),
                canarioEmpresaAlheia, canarioVeiculoAlheio, "Modelo de outra empresa");

        mvc.perform(get("/v1/portal/veiculos/{veiculoId}/entregas/{eventoId}/comprovante.pdf",
                        veiculoId, Long.MAX_VALUE)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos/{veiculoId}/entregas/{eventoId}/comprovante.pdf",
                        outroVeiculoId, eventoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos/{veiculoId}/entregas/{eventoId}/comprovante.pdf",
                        veiculoId, eventoId)
                        .header("Authorization", "Bearer " + outraOficina.credencial())
                        .header("X-Portal-Vinculo", outraOficina.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos/{veiculoId}/entregas/{eventoId}/comprovante.pdf",
                        veiculoId, eventoId)
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void observacoesInternasDePatioEOrdemNaoSaoExpostasNoHistoricoPortal() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT28-OBSERVACOES-INTERNAS");
        long veiculoId = criarVeiculo(oficina, "PAT2801", "Marca Privacidade", "Modelo Privacidade");
        long statusId = criarStatusOs(oficina.empresaId(), "PAT28");
        long ordemId = criarOsComStatus(oficina, veiculoId, "PAT28-" + oficina.empresaId(), statusId);
        String observacaoOsInterna = "CTPAT28_OS_INTERNA_NAO_EXPOR_" + oficina.empresaId();
        jdbc.update("update public.ordens_servico set observacoes_internas=? where id=? and empresa_id=?",
                observacaoOsInterna, ordemId, oficina.empresaId());
        String observacaoPatioInterna = "CTPAT28_PATIO_INTERNO_NAO_EXPOR_" + oficina.empresaId();
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA privacidade pátio',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficina.empresaId(), "PAT28" + oficina.empresaId());
        long atividadeId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,data_entrada,saida_prevista,
                     observacao_inicial,estado)
                values (?,?,?,?,?,current_timestamp,current_timestamp + interval '2 hours',?,'ATIVA') returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId, statusId,
                observacaoPatioInterna);
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());

        var resposta = mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recepcoes", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$.observacaoInicial").doesNotExist())
                .andExpect(jsonPath("$.observacoesInternas").doesNotExist())
                .andReturn();
        String conteudoPortal = resposta.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(conteudoPortal).doesNotContain(observacaoPatioInterna, observacaoOsInterna,
                "observacao_inicial", "observacaoInicial", "observacoes_internas", "observacoesInternas");
        assertThat(jdbc.queryForObject("select observacao_inicial from public.patio_atividades where id=?",
                String.class, atividadeId)).isEqualTo(observacaoPatioInterna);
        assertThat(jdbc.queryForObject("select observacoes_internas from public.ordens_servico where id=?",
                String.class, ordemId)).isEqualTo(observacaoOsInterna);
    }

    private JsonNode encontrarAndamento(JsonNode andamentos, String numeroOs) {
        for (JsonNode andamento : andamentos) {
            if (numeroOs.equals(andamento.path("ordemServico").asText())) return andamento;
        }
        throw new AssertionError("Andamento não encontrado para OS " + numeroOs);
    }

    @Test
    void correcaoDaAtividadeRegistraCamposVersaoAutorEInstanteNoHistorico() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT16-CORRECAO");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT1601", "Marca Correção", "Modelo Correção");
        long statusAtividade = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA auditoria',current_date,'ATIVO',current_timestamp,0)
                returning id
                """, Long.class, oficina.empresaId(), "PAT16" + oficina.empresaId());
        long atividadeId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,
                     data_entrada,saida_prevista,observacao_inicial,estado)
                values (?,?,?,?,?,timestamp '2026-12-07 09:00:00',timestamp '2026-12-07 10:00:00',
                        'Observação privada original','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId, statusAtividade);

        mvc.perform(put("/v1/patio/atividades/{id}", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "clienteId", oficina.clienteId(),
                                "veiculoId", veiculoId,
                                "orcamentistaId", funcionarioId,
                                "statusOSId", statusAtividade,
                                "dataEntrada", "2026-12-07T09:00:00",
                                "saidaPrevista", "2026-12-07T12:30:00",
                                "observacaoInicial", "Observação privada corrigida",
                                "versao", 0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.versao").value(1))
                .andExpect(jsonPath("$.data.saidaPrevista").value("2026-12-07T12:30:00"));

        var historico = mvc.perform(get("/v1/patio/atividades/{id}/historico", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode resposta = json.readTree(historico.getResponse().getContentAsString(StandardCharsets.UTF_8));
        JsonNode eventos = resposta.isArray() ? resposta : resposta.path("data");
        JsonNode correcao = eventos.get(0);
        assertThat(correcao.path("tipo").asText()).isEqualTo("ATUALIZADA");
        assertThat(correcao.path("descricao").asText())
                .contains("Correção v0→v1", "saidaPrevista", "2026-12-07T10:00", "2026-12-07T12:30", "observacaoInicial");
        assertThat(correcao.path("dataCadastro").asText()).isNotBlank();
        assertThat(correcao.path("autor").asText()).isNotBlank();
        assertThat(correcao.path("descricao").asText())
                .doesNotContain("Observação privada original", "Observação privada corrigida");
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='ATUALIZADA'
                  and usuario_id is not null and data_cadastro is not null
                """, Integer.class, oficina.empresaId(), atividadeId)).isEqualTo(1);
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    void recepcaoEntregaConcorrentesEAtualizacaoComVersaoAntigaSaoTratadas() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT18-CONCORRENCIA");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT1801", "Marca Concorrência", "Modelo Concorrência");
        long statusProntoRetirada = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long ordemServico = criarOsComStatus(oficina, veiculoId,
                "PAT18-R-" + oficina.empresaId(), statusProntoRetirada);
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA concorrência',current_date,'ATIVO',current_timestamp,0)
                returning id
                """, Long.class, oficina.empresaId(), "PAT18" + oficina.empresaId());
        long atividadeId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,ordem_servico_id,
                     data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,?,current_timestamp - interval '2 hours',
                        current_timestamp + interval '2 hours','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId,
                statusProntoRetirada, ordemServico);

        String pathRecepcao = "/v1/patio/atividades/" + atividadeId + "/recepcao";
        var recepcoes = postarEmParalelo(
                requestPutJson(pathRecepcao, oficina.adminInterno(), oficina.empresaId(), Map.of()),
                requestPutJson(pathRecepcao, oficina.adminInterno(), oficina.empresaId(), Map.of()));
        assertThat(recepcoes).extracting(HttpResponse::statusCode).containsOnly(200);
        String recepcaoA = json.readTree(recepcoes.get(0).body()).path("data").path("recepcaoRealEm").asText();
        String recepcaoB = json.readTree(recepcoes.get(1).body()).path("data").path("recepcaoRealEm").asText();
        assertThat(recepcaoA).isNotBlank().isEqualTo(recepcaoB);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='RECEBIDA'
                """, Integer.class, oficina.empresaId(), atividadeId)).isEqualTo(1);

        String dataEntrada = jdbc.queryForObject("""
                select replace(to_char(current_timestamp - interval '1 hour','YYYY-MM-DD HH24:MI:SS'),' ','T')
                """, String.class);
        String previsaoVigente = jdbc.queryForObject("""
                select replace(to_char(current_timestamp + interval '3 hours','YYYY-MM-DD HH24:MI:SS'),' ','T')
                """, String.class);
        String previsaoAntiga = jdbc.queryForObject("""
                select replace(to_char(current_timestamp + interval '4 hours','YYYY-MM-DD HH24:MI:SS'),' ','T')
                """, String.class);
        var correcaoAtual = Map.of("clienteId", oficina.clienteId(), "veiculoId", veiculoId,
                "orcamentistaId", funcionarioId, "statusOSId", statusProntoRetirada,
                "dataEntrada", dataEntrada, "saidaPrevista", previsaoVigente,
                "observacaoInicial", "Previsão atual", "versao", 0);
        mvc.perform(put("/v1/patio/atividades/{id}", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(correcaoAtual)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.versao").value(1));
        var correcaoObsoleta = Map.of("clienteId", oficina.clienteId(), "veiculoId", veiculoId,
                "orcamentistaId", funcionarioId, "statusOSId", statusProntoRetirada,
                "dataEntrada", dataEntrada, "saidaPrevista", previsaoAntiga,
                "observacaoInicial", "Previsão obsoleta", "versao", 0);
        mvc.perform(put("/v1/patio/atividades/{id}", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(correcaoObsoleta)))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select versao from public.patio_atividades where id=?",
                Integer.class, atividadeId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select replace(to_char(saida_prevista,'YYYY-MM-DD HH24:MI:SS'),' ','T')
                from public.patio_atividades where id=?
                """, String.class, atividadeId)).isEqualTo(previsaoVigente);

        String pathEntrega = "/v1/patio/atividades/" + atividadeId + "/entrega";
        var entregas = postarEmParalelo(
                requestPutJson(pathEntrega, oficina.adminInterno(), oficina.empresaId(), Map.of()),
                requestPutJson(pathEntrega, oficina.adminInterno(), oficina.empresaId(), Map.of()));
        assertThat(entregas).extracting(HttpResponse::statusCode).containsOnly(200);
        String saidaA = json.readTree(entregas.get(0).body()).path("data").path("saidaReal").asText();
        String saidaB = json.readTree(entregas.get(1).body()).path("data").path("saidaReal").asText();
        assertThat(saidaA).isNotBlank().isEqualTo(saidaB);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='ENTREGUE'
                """, Integer.class, oficina.empresaId(), atividadeId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select estado from public.patio_atividades where empresa_id=? and id=?
                """, String.class, oficina.empresaId(), atividadeId)).isEqualTo("CONCLUIDA");
        assertThat(jdbc.queryForObject("""
                select s.codigo from public.ordens_servico os
                join public.status_os s on s.id=os.status_id and s.empresa_id=os.empresa_id
                where os.empresa_id=? and os.id=?
                """, String.class, oficina.empresaId(), ordemServico)).isEqualTo("ENTREGUE");
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    void falhaAoGravarEventoDeEntregaReverteOsEAtividade() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT19-ROLLBACK");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT1901", "Marca Rollback", "Modelo Rollback");
        long statusProntoRetirada = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long ordemServico = criarOsComStatus(oficina, veiculoId,
                "PAT19-R-" + oficina.empresaId(), statusProntoRetirada);
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA rollback',current_date,'ATIVO',current_timestamp,0)
                returning id
                """, Long.class, oficina.empresaId(), "PAT19" + oficina.empresaId());
        long atividadeId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,ordem_servico_id,
                     data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,?,current_timestamp,current_timestamp + interval '1 day','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioId,
                statusProntoRetirada, ordemServico);
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());

        String triggerName = "qa_fail_entrega_" + oficina.empresaId();
        String functionName = "qa_fail_entrega_" + oficina.empresaId();
        jdbc.execute("DROP TRIGGER IF EXISTS " + triggerName + " ON public.patio_atividade_eventos");
        jdbc.execute("DROP FUNCTION IF EXISTS public." + functionName + "()");
        jdbc.execute("""
                CREATE FUNCTION public.%s() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    IF NEW.tipo = 'ENTREGUE' AND NEW.atividade_id = %d THEN
                        RAISE EXCEPTION 'CT-PAT-019 synthetic delivery event failure';
                    END IF;
                    RETURN NEW;
                END;
                $$
                """.formatted(functionName, atividadeId));
        jdbc.execute("CREATE TRIGGER " + triggerName
                + " BEFORE INSERT ON public.patio_atividade_eventos FOR EACH ROW EXECUTE FUNCTION public."
                + functionName + "()");
        try {
            mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeId)
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                    .andExpect(status().is5xxServerError());

            assertThat(jdbc.queryForObject("""
                    select estado='ATIVA' and saida_real is null and versao=0
                    from public.patio_atividades where empresa_id=? and id=?
                    """, Boolean.class, oficina.empresaId(), atividadeId)).isTrue();
            assertThat(jdbc.queryForObject("""
                    select s.codigo='PRONTO_RETIRADA' and os.data_entrega is null
                    from public.ordens_servico os
                    join public.status_os s on s.id=os.status_id and s.empresa_id=os.empresa_id
                    where os.empresa_id=? and os.id=?
                    """, Boolean.class, oficina.empresaId(), ordemServico)).isTrue();
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.patio_atividade_eventos
                    where empresa_id=? and atividade_id=? and tipo='RECEBIDA'
                    """, Integer.class, oficina.empresaId(), atividadeId)).isEqualTo(1);
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.patio_atividade_eventos
                    where empresa_id=? and atividade_id=? and tipo='ENTREGUE'
                    """, Integer.class, oficina.empresaId(), atividadeId)).isZero();
        } finally {
            jdbc.execute("DROP TRIGGER IF EXISTS " + triggerName + " ON public.patio_atividade_eventos");
            jdbc.execute("DROP FUNCTION IF EXISTS public." + functionName + "()");
        }
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    void atividadeVinculadaMantemClienteEVeiculoDaOrdemDeServico() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT20-ASSOCIACAO");
        statusOSProvisioner.provisionar(oficina.empresaId());
        long veiculoId = criarVeiculo(oficina, "PAT2001", "Marca Associação", "Modelo Associação");
        long statusId = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long funcionarioId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA associação',current_date,'ATIVO',current_timestamp,0)
                returning id
                """, Long.class, oficina.empresaId(), "PAT20" + oficina.empresaId());
        LocalDateTime entrada = LocalDateTime.now().withNano(0);
        LocalDateTime saida = entrada.plusHours(3);
        var respostaCriacao = mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficina.clienteId(),
                                "veiculoId", veiculoId, "orcamentistaId", funcionarioId,
                                "statusOSId", statusId, "dataEntrada", entrada,
                                "saidaPrevista", saida, "gerarOrdemServico", true))))
                .andExpect(status().isOk()).andReturn();
        JsonNode atividadeCriada = json.readTree(respostaCriacao.getResponse().getContentAsString()).path("data");
        long atividadeId = atividadeCriada.path("id").asLong();
        long ordemServicoId = atividadeCriada.path("ordemServicoId").asLong();
        assertThat(ordemServicoId).isPositive();
        assertThat(atividadeCriada.path("numeroOS").asText()).isNotBlank();
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividades a
                join public.ordens_servico os on os.empresa_id=a.empresa_id and os.id=a.ordem_servico_id
                where a.empresa_id=? and a.id=? and os.id=?
                  and a.cliente_id=os.cliente_id and a.veiculo_id=os.veiculo_id
                  and a.status_os_id=os.status_id and os.numero_os=?
                """, Integer.class, oficina.empresaId(), atividadeId, ordemServicoId,
                atividadeCriada.path("numeroOS").asText())).isEqualTo(1);

        long outroCliente = cliente(oficina.empresaId(), "pat20-outro-cliente-" + oficina.empresaId() + "@example.invalid");
        long outroVeiculo = jdbc.queryForObject("""
                insert into public.veiculos
                    (empresa_id,cliente_id,placa,marca_informada,modelo_informado,
                     versao_informada,ano_fabricacao_informado,ano_modelo_informado,
                     quilometragem_atual,status,data_cadastro)
                values (?,?,'PAT2099','Outra marca','Outro modelo','Versão QA',2020,2021,100,'ATIVO',now())
                returning id
                """, Long.class, oficina.empresaId(), outroCliente);
        mvc.perform(put("/v1/patio/atividades/{id}", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", outroCliente,
                                "veiculoId", outroVeiculo, "orcamentistaId", funcionarioId,
                                "statusOSId", statusId, "dataEntrada", entrada,
                                "saidaPrevista", saida, "versao", 0))))
                .andExpect(status().isConflict());

        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividades a
                join public.ordens_servico os on os.empresa_id=a.empresa_id and os.id=a.ordem_servico_id
                where a.empresa_id=? and a.id=? and a.cliente_id=os.cliente_id
                  and a.veiculo_id=os.veiculo_id and a.cliente_id=? and a.veiculo_id=?
                  and a.versao=0 and os.status_id=a.status_os_id
                """, Integer.class, oficina.empresaId(), atividadeId, oficina.clienteId(), veiculoId)).isEqualTo(1);
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    void clienteVeiculoEEmpresaCruzadosSaoNegadosNoPatioEPortal() throws Exception {
        PortalLinkAtivo oficinaA = criarVinculoAtivo("PAT21-OFICINA-A");
        PortalLinkAtivo oficinaB = criarVinculoAtivo("PAT21-OFICINA-B");
        statusOSProvisioner.provisionar(oficinaA.empresaId());
        long veiculoA = criarVeiculo(oficinaA, "PAT2101", "Marca A", "Modelo A");
        long veiculoB = criarVeiculo(oficinaB, "PAT2102", "Marca B", "Modelo B");
        long segundoClienteA = cliente(oficinaA.empresaId(),
                "pat21-segundo-cliente-" + oficinaA.empresaId() + "@example.invalid");
        long veiculoSegundoClienteA = jdbc.queryForObject("""
                insert into public.veiculos
                    (empresa_id,cliente_id,placa,marca_informada,modelo_informado,
                     versao_informada,ano_fabricacao_informado,ano_modelo_informado,
                     quilometragem_atual,status,data_cadastro)
                values (?,?,'PAT2103','Marca A2','Modelo A2','Versão QA',2020,2021,100,'ATIVO',now())
                returning id
                """, Long.class, oficinaA.empresaId(), segundoClienteA);
        long statusA = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficinaA.empresaId());
        long funcionarioA = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA tenant',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficinaA.empresaId(), "PAT21" + oficinaA.empresaId());
        LocalDateTime entrada = LocalDateTime.now().withNano(0);
        LocalDateTime saida = entrada.plusHours(2);

        mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficinaA.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficinaA.clienteId(),
                                "veiculoId", veiculoSegundoClienteA, "orcamentistaId", funcionarioA,
                                "statusOSId", statusA, "dataEntrada", entrada,
                                "saidaPrevista", saida, "gerarOrdemServico", false))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficinaA.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficinaA.clienteId(),
                                "veiculoId", veiculoB, "orcamentistaId", funcionarioA,
                                "statusOSId", statusA, "dataEntrada", entrada,
                                "saidaPrevista", saida, "gerarOrdemServico", false))))
                .andExpect(status().isUnprocessableEntity());

        var criacaoValida = mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficinaA.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficinaA.clienteId(),
                                "veiculoId", veiculoA, "orcamentistaId", funcionarioA,
                                "statusOSId", statusA, "dataEntrada", entrada,
                                "saidaPrevista", saida, "gerarOrdemServico", false))))
                .andExpect(status().isOk()).andReturn();
        long atividadeA = json.readTree(criacaoValida.getResponse().getContentAsString())
                .path("data").path("id").asLong();
        mvc.perform(put("/v1/patio/atividades/{id}", atividadeA)
                        .header("Authorization", "Bearer " + oficinaA.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaA.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficinaA.clienteId(),
                                "veiculoId", veiculoSegundoClienteA, "orcamentistaId", funcionarioA,
                                "statusOSId", statusA, "dataEntrada", entrada,
                                "saidaPrevista", saida, "versao", 0))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(get("/v1/patio/atividades/{id}", atividadeA)
                        .header("Authorization", "Bearer " + oficinaB.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficinaB.empresaId())))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoB)
                        .header("Authorization", "Bearer " + oficinaA.credencial())
                        .header("X-Portal-Vinculo", oficinaA.vinculoId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculoA)
                        .header("Authorization", "Bearer " + oficinaB.credencial())
                        .header("X-Portal-Vinculo", oficinaB.vinculoId()))
                .andExpect(status().isNotFound());

        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividades
                where empresa_id=? and id=? and cliente_id=? and veiculo_id=? and versao=0
                  and ordem_servico_id is null
                """, Integer.class, oficinaA.empresaId(), atividadeA, oficinaA.clienteId(), veiculoA)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                select count(*) from public.patio_atividades a
                join public.veiculos v on v.id=a.veiculo_id and v.empresa_id=a.empresa_id
                where a.empresa_id=? and a.id=? and a.cliente_id=v.cliente_id
                """, Integer.class, oficinaA.empresaId(), atividadeA)).isEqualTo(1);
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    void midiaInternaDoPatioNaoPodeSerAcessadaPeloPortal() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT22-MIDIA-INTERNA");
        long veiculo = criarVeiculo(oficina, "PAT2201", "Marca Mídia", "Modelo Mídia");
        long statusId = criarStatusOs(oficina.empresaId(), "PAT22_ATENDIMENTO");
        long funcionario = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA mídia',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficina.empresaId(), "PAT22" + oficina.empresaId());
        LocalDateTime entrada = LocalDateTime.now().withNano(0);
        var criada = mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficina.clienteId(),
                                "veiculoId", veiculo, "orcamentistaId", funcionario,
                                "statusOSId", statusId, "dataEntrada", entrada,
                                "saidaPrevista", entrada.plusHours(2), "gerarOrdemServico", false))))
                .andExpect(status().isOk()).andReturn();
        long atividadeId = json.readTree(criada.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());

        String nomePrivado = "CTPAT22_INTERNO_" + oficina.empresaId() + ".png";
        byte[] pngAssinatura = new byte[] {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10};
        Long midiaId = null;
        try {
            var upload = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                            .multipart("/v1/patio/atividades/{id}/midias", atividadeId)
                            .file(new MockMultipartFile("arquivo", nomePrivado, "image/png", pngAssinatura))
                            .param("visibilidade", "INTERNO")
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                    .andExpect(status().isOk()).andReturn();
            JsonNode midia = json.readTree(upload.getResponse().getContentAsString()).path("data");
            midiaId = midia.path("id").asLong();
            assertThat(midia.path("visibilidade").asText()).isEqualTo("INTERNO");
            assertThat(jdbc.queryForObject("select visibilidade from public.patio_atividade_midias where empresa_id=? and id=?",
                    String.class, oficina.empresaId(), midiaId)).isEqualTo("INTERNO");

            var downloadInterno = mvc.perform(get("/v1/patio/midias/{id}/arquivo", midiaId)
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                    .andExpect(status().isOk()).andReturn();
            assertThat(downloadInterno.getResponse().getContentType()).startsWith("image/png");
            assertThat(downloadInterno.getResponse().getContentAsByteArray()).containsExactly(pngAssinatura);

            var downloadPortal = mvc.perform(get("/v1/patio/midias/{id}/arquivo", midiaId)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andReturn();
            assertThat(downloadPortal.getResponse().getStatus()).isBetween(400, 499);
            assertThat(new String(downloadPortal.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8))
                    .doesNotContain(nomePrivado, "caminho_armazenamento");

            var historicoPortal = mvc.perform(get("/v1/portal/veiculos/{id}/recepcoes", veiculo)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.recepcoes.length()").value(1))
                    .andReturn();
            String projection = historicoPortal.getResponse().getContentAsString();
            assertThat(projection).doesNotContain(nomePrivado, "INTERNO", "caminho_armazenamento", "midiaId");
        } finally {
            if (midiaId != null) {
                mvc.perform(delete("/v1/patio/midias/{id}", midiaId)
                                .header("Authorization", "Bearer " + oficina.adminInterno())
                                .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                        .andExpect(status().isOk());
            }
        }
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_midias where empresa_id=? and nome_arquivo=?",
                Integer.class, oficina.empresaId(), nomePrivado)).isZero();
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    void midiaPublicadaDoPatioEExibidaSomenteAoVinculoAutorizado() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT23-MIDIA-PUBLICADA");
        long veiculo = criarVeiculo(oficina, "PAT2301", "Marca Mídia", "Modelo Mídia");
        long veiculoOutro = criarVeiculo(oficina, "PAT2302", "Marca Mídia", "Outro veículo");
        long statusId = criarStatusOs(oficina.empresaId(), "PAT23_ATENDIMENTO");
        long funcionario = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA mídia publicada',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficina.empresaId(), "PAT23" + oficina.empresaId());
        LocalDateTime entrada = LocalDateTime.now().withNano(0);
        var criada = mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficina.clienteId(),
                                "veiculoId", veiculo, "orcamentistaId", funcionario,
                                "statusOSId", statusId, "dataEntrada", entrada,
                                "saidaPrevista", entrada.plusHours(2), "gerarOrdemServico", false))))
                .andExpect(status().isOk()).andReturn();
        long atividadeId = json.readTree(criada.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());

        String nomeInterno = "CTPAT23_INTERNO_" + oficina.empresaId() + ".png";
        String nomePublicado = "CTPAT23_PUBLICADA_" + oficina.empresaId() + ".png";
        byte[] png = pngSinteticoValido();
        Long midiaInternaId = null;
        Long midiaPublicadaId = null;
        try {
            midiaInternaId = enviarMidiaPatio(oficina, atividadeId, nomeInterno, png, "INTERNO");
            midiaPublicadaId = enviarMidiaPatio(oficina, atividadeId, nomePublicado, png, "TODOS");
            assertThat(jdbc.queryForObject("select visibilidade from public.patio_atividade_midias where empresa_id=? and id=?",
                    String.class, oficina.empresaId(), midiaPublicadaId)).isEqualTo("TODOS");

            var listagem = mvc.perform(get("/v1/portal/veiculos/{id}/midias", veiculo)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                    .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                    .andExpect(jsonPath("$[0].id").value(Long.toString(midiaPublicadaId)))
                    .andExpect(jsonPath("$[0].nomeArquivo").value(nomePublicado))
                    .andExpect(jsonPath("$[0].tipoMime").value("image/png"))
                    .andReturn();
            String listagemJson = listagem.getResponse().getContentAsString(StandardCharsets.UTF_8);
            assertThat(listagemJson).doesNotContain(nomeInterno, "INTERNO", "caminho_armazenamento", "tamanho_bytes");

            var arquivoPublico = mvc.perform(get("/v1/portal/veiculos/{veiculoId}/midias/{midiaId}/arquivo",
                                    veiculo, midiaPublicadaId)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                    .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                    .andExpect(header().string("Content-Disposition", "inline; filename=\"midia-" + midiaPublicadaId + ".png\""))
                    .andExpect(content().contentTypeCompatibleWith(MediaType.IMAGE_PNG))
                    .andReturn();
            assertThat(arquivoPublico.getResponse().getContentAsByteArray()).containsExactly(png);

            mvc.perform(get("/v1/portal/veiculos/{veiculoId}/midias/{midiaId}/arquivo", veiculo, midiaInternaId)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isNotFound());
            mvc.perform(get("/v1/portal/veiculos/{veiculoId}/midias/{midiaId}/arquivo", veiculoOutro, midiaPublicadaId)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isNotFound());
            mvc.perform(get("/v1/portal/veiculos/{id}/midias", veiculoOutro)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        } finally {
            if (midiaPublicadaId != null) {
                mvc.perform(delete("/v1/patio/midias/{id}", midiaPublicadaId)
                                .header("Authorization", "Bearer " + oficina.adminInterno())
                                .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                        .andExpect(status().isOk());
            }
            if (midiaInternaId != null) {
                mvc.perform(delete("/v1/patio/midias/{id}", midiaInternaId)
                                .header("Authorization", "Bearer " + oficina.adminInterno())
                                .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                        .andExpect(status().isOk());
            }
        }
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_midias where empresa_id=? and nome_arquivo in (?,?)",
                Integer.class, oficina.empresaId(), nomeInterno, nomePublicado)).isZero();
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    void revogacaoDoVinculoBloqueiaListagemEDownloadDeMidia() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT24-REVOGACAO-MIDIA");
        long veiculo = criarVeiculo(oficina, "PAT2401", "Marca Revogação", "Modelo Revogação");
        long statusId = criarStatusOs(oficina.empresaId(), "PAT24_ATENDIMENTO");
        long funcionario = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA revogação',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficina.empresaId(), "PAT24" + oficina.empresaId());
        LocalDateTime entrada = LocalDateTime.now().withNano(0);
        var criada = mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficina.clienteId(),
                                "veiculoId", veiculo, "orcamentistaId", funcionario,
                                "statusOSId", statusId, "dataEntrada", entrada,
                                "saidaPrevista", entrada.plusHours(2), "gerarOrdemServico", false))))
                .andExpect(status().isOk()).andReturn();
        long atividadeId = json.readTree(criada.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());

        String nomePublicado = "CTPAT24_PUBLICADA_" + oficina.empresaId() + ".png";
        byte[] png = pngSinteticoValido();
        Long midiaId = null;
        try {
            midiaId = enviarMidiaPatio(oficina, atividadeId, nomePublicado, png, "TODOS");
            mvc.perform(get("/v1/portal/veiculos/{id}/midias", veiculo)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isOk()).andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)));
            mvc.perform(get("/v1/portal/veiculos/{veiculoId}/midias/{midiaId}/arquivo", veiculo, midiaId)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isOk()).andExpect(content().contentTypeCompatibleWith(MediaType.IMAGE_PNG))
                    .andExpect(content().bytes(png));

            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                                    "/v1/clientes/{clienteId}/acesso-portal/{vinculoId}/estado",
                                    oficina.clienteId(), Long.parseLong(oficina.vinculoId()))
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of("estado", "REVOGADO", "motivo", "CT-PAT-024 QA"))))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.estado").value("REVOGADO"));
            assertThat(jdbc.queryForObject("select estado from public.vinculos_portal where id=?",
                    String.class, Long.parseLong(oficina.vinculoId()))).isEqualTo("REVOGADO");

            mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + oficina.credencial()))
                    .andExpect(status().isOk());
            var listagemRevogada = mvc.perform(get("/v1/portal/veiculos/{id}/midias", veiculo)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isForbidden()).andReturn();
            assertThat(new String(listagemRevogada.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8))
                    .doesNotContain(nomePublicado, "caminho_armazenamento");
            var downloadRevogado = mvc.perform(get("/v1/portal/veiculos/{veiculoId}/midias/{midiaId}/arquivo", veiculo, midiaId)
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isForbidden()).andReturn();
            assertThat(downloadRevogado.getResponse().getContentType()).contains("application/json");
            String downloadRevogadoJson = new String(downloadRevogado.getResponse().getContentAsByteArray(),
                    StandardCharsets.UTF_8);
            assertThat(downloadRevogadoJson).startsWith("{").doesNotContain(nomePublicado, "caminho_armazenamento", "image/png");
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.sessoes_portal s join public.contas_portal c on c.id=s.conta_id
                    where c.email_normalizado=? and s.revogada_em is null
                    """, Integer.class, oficina.email())).isEqualTo(1);
        } finally {
            if (midiaId != null) {
                mvc.perform(delete("/v1/patio/midias/{id}", midiaId)
                                .header("Authorization", "Bearer " + oficina.adminInterno())
                                .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                        .andExpect(status().isOk());
            }
        }
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_midias where empresa_id=? and nome_arquivo=?",
                Integer.class, oficina.empresaId(), nomePublicado)).isZero();
    }

    @Test
    void conclusaoTecnicaDaOsNaoGeraEntregaNemEtapaEntregueNoPortal() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT09-CONCLUSAO");
        long veiculoId = criarVeiculo(oficina, "PAT9009", "Marca Conclusão", "Modelo Conclusão");
        long statusConcluido = jdbc.queryForObject("""
                insert into public.status_os
                    (empresa_id, nome, codigo, finaliza_os, cancela_os, sistema, ativo, data_cadastro)
                values (?, 'Concluída tecnicamente', 'CONCLUIDO', true, false, true, true, current_timestamp)
                returning id
                """, Long.class, oficina.empresaId());
        long ordemServico = criarOsComStatus(oficina, veiculoId,
                "PAT9-C-" + oficina.empresaId(), statusConcluido);
        jdbc.update("update public.ordens_servico set data_fim_execucao=current_timestamp where id=? and empresa_id=?",
                ordemServico, oficina.empresaId());
        jdbc.update("""
                insert into public.itens_os_servicos
                    (empresa_id, ordem_servico_id, descricao, quantidade, valor_unitario, valor_total,
                     valor_final, aprovado_cliente, data_aprovacao_cliente, status_execucao, data_inicio_execucao,
                     data_fim_execucao)
                values (?, ?, 'Serviço técnico concluído', 1, 120, 120, 120, true, current_timestamp,
                        'CONCLUIDO', current_timestamp - interval '30 minutes', current_timestamp)
                """, oficina.empresaId(), ordemServico);

        mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));

        assertThat(jdbc.queryForObject("select data_fim_execucao is not null from public.ordens_servico where id=? and empresa_id=?",
                Boolean.class, ordemServico, oficina.empresaId())).isTrue();
        assertThat(jdbc.queryForObject("select data_entrega is null from public.ordens_servico where id=? and empresa_id=?",
                Boolean.class, ordemServico, oficina.empresaId())).isTrue();
        assertThat(jdbc.queryForObject("select status_execucao from public.itens_os_servicos where ordem_servico_id=? and empresa_id=?",
                String.class, ordemServico, oficina.empresaId())).isEqualTo("CONCLUIDO");
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_eventos where empresa_id=? and tipo='ENTREGUE'",
                Integer.class, oficina.empresaId())).isZero();

        mvc.perform(get("/v1/portal/servicos/andamentos").header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void recebimentoFinanceiroDaOsNaoGeraEntregaNemEtapaEntregueNoPortal() throws Exception {
        PortalLinkAtivo oficina = criarVinculoAtivo("PAT10-FINANCEIRO");
        long veiculoId = criarVeiculo(oficina, "PAT1010", "Marca Financeira", "Modelo Financeiro");
        long statusAtendimento = criarStatusOs(oficina.empresaId(), "EM_ATENDIMENTO");
        long ordemServico = criarOsComStatus(oficina, veiculoId,
                "PAT10-F-" + oficina.empresaId(), statusAtendimento);
        BigDecimal valor = new BigDecimal("120.00");
        long fatura = jdbc.queryForObject("""
                insert into public.fin_faturas
                    (empresa_id, numero_fatura, cliente_id, ordem_servico_id, tipo_fatura,
                     data_emissao, data_vencimento, valor_total, valor_pago, valor_pendente, status)
                values (?, ?, ?, ?, 'OS', current_date, current_date, ?, ?, 0, 'PAGO')
                returning id
                """, Long.class, oficina.empresaId(), "FAT-PAT10-" + oficina.empresaId(),
                oficina.clienteId(), ordemServico, valor, valor);
        long titulo = jdbc.queryForObject("""
                insert into public.fin_contas_receber
                    (empresa_id, numero_titulo, cliente_id, fatura_id, tipo_titulo, data_emissao,
                     data_vencimento, valor_nominal, valor_pago, valor_pendente, status, descricao)
                values (?, ?, ?, ?, 'FATURA', current_date, current_date, ?, ?, 0, 'PAGO',
                        'Recebimento sintético do teste CT-PAT-010')
                returning id
                """, Long.class, oficina.empresaId(), "TIT-PAT10-" + oficina.empresaId(),
                oficina.clienteId(), fatura, valor, valor);
        jdbc.update("""
                insert into public.fin_recebimentos_titulos
                    (empresa_id, conta_receber_id, data_recebimento, valor_recebido)
                values (?, ?, current_date, ?)
                """, oficina.empresaId(), titulo, valor);

        mvc.perform(get("/v1/portal/servicos/andamentos")
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(0)));

        assertThat(jdbc.queryForObject("select status from public.fin_faturas where id=? and empresa_id=?",
                String.class, fatura, oficina.empresaId())).isEqualTo("PAGO");
        assertThat(jdbc.queryForObject("select count(*) from public.fin_recebimentos_titulos where conta_receber_id=? and empresa_id=?",
                Integer.class, titulo, oficina.empresaId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("select data_entrega is null from public.ordens_servico where id=? and empresa_id=?",
                Boolean.class, ordemServico, oficina.empresaId())).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from public.patio_atividade_eventos where empresa_id=? and tipo='ENTREGUE'",
                Integer.class, oficina.empresaId())).isZero();
    }

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    @EnabledIfSystemProperty(named = "portal.playwright.enabled", matches = "true")
    void playwrightClienteAlteraPreferenciaOperacionalComAutenticacaoReal() throws Exception {
        PortalLinkAtivo conta = criarVinculoAtivo("PW-PREFERENCIAS");
        notificacoes.registrarEventoOperacional(conta.empresaId(), conta.clienteId(), "AGENDAMENTO",
                "PW_NOTIFICACAO:" + conta.vinculoId(), "Agendamento atualizado pelo Portal",
                "A oficina confirmou uma nova atualização para seu agendamento.", "AGENDAMENTO", "99001");
        jdbc.update("UPDATE public.empresa SET telefone=? WHERE id=?", "+55 11 99999-0000", conta.empresaId());
        long veiculoInicio = criarVeiculo(conta, "PWKBD01", "Marca Teclado", "Modelo Contraste");
        long statusEntregue = criarStatusOs(conta.empresaId(), "ENTREGUE");
        long ultimoServicoInicio = criarOsComStatus(conta, veiculoInicio,
                "PW-ULTIMO-" + conta.empresaId(), statusEntregue);
        jdbc.update("update public.ordens_servico set data_entrega=? where empresa_id=? and id=?",
                java.sql.Timestamp.valueOf(LocalDateTime.of(2026, 11, 25, 16, 30)),
                conta.empresaId(), ultimoServicoInicio);
        long orcamentoVisual = criarOrcamento(conta, veiculoInicio,
                "Revisão sintética para auditoria visual", true);
        Path repositorio = Path.of("").toAbsolutePath().normalize();
        if (!Files.exists(repositorio.resolve("PortalCliente"))) repositorio = repositorio.getParent();
        Path portal = repositorio.resolve("PortalCliente");
        Path frontend = repositorio.resolve("FrontEnd");
        Path executor = frontend.resolve("playwright/portal-preferencias-real-smoke.cjs");
        Path screenshotDesktop = repositorio.resolve(
                "qa/homologacao/14-portal-cliente/evidencias/ui/portal-preferencias-operacionais-real.png");
        Path screenshotMobile = repositorio.resolve(
                "qa/homologacao/14-portal-cliente/evidencias/ui/portal-preferencias-operacionais-mobile-390.png");
        Path screenshotNotificacoes = repositorio.resolve(
                "qa/homologacao/14-portal-cliente/evidencias/ui/portal-notificacoes-operacionais-real.png");
        Path screenshotNotificacoesMobile = repositorio.resolve(
                "qa/homologacao/14-portal-cliente/evidencias/ui/portal-notificacoes-operacionais-mobile-390.png");
        assertThat(Files.isRegularFile(executor)).isTrue();

        int frontendPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            frontendPort = socket.getLocalPort();
        }
        Path log = Files.createTempFile("portal-preferencias-e2e-", ".log");
        String nextBin = portal.resolve("node_modules/next/dist/bin/next").toString();
        ProcessBuilder serverBuilder = new ProcessBuilder("node", nextBin, "start", "--hostname", "127.0.0.1",
                "--port", Integer.toString(frontendPort))
                .directory(portal.toFile()).redirectErrorStream(true).redirectOutput(log.toFile());
        serverBuilder.environment().put("PORTAL_BACKEND_URL", "http://127.0.0.1:" + serverPort);
        serverBuilder.environment().put("NEXT_TELEMETRY_DISABLED", "1");
        serverBuilder.environment().put("PORTAL_E2E_LOCAL_HTTP", "true");
        Process portalServer = serverBuilder.start();
        try {
            aguardarPortalPronto(portalServer, frontendPort, log);
            ProcessBuilder playwrightBuilder = new ProcessBuilder("node", executor.toString())
                    .directory(frontend.toFile()).redirectErrorStream(true)
                    .redirectOutput(ProcessBuilder.Redirect.appendTo(log.toFile()));
            playwrightBuilder.environment().put("PORTAL_E2E_BASE_URL", "http://127.0.0.1:" + frontendPort);
            playwrightBuilder.environment().put("PORTAL_E2E_EMAIL", conta.email());
            playwrightBuilder.environment().put("PORTAL_E2E_PASSWORD", conta.senha());
            playwrightBuilder.environment().put("PORTAL_E2E_DESKTOP_SCREENSHOT", screenshotDesktop.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_MOBILE_SCREENSHOT", screenshotMobile.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_EXPECTED_BUDGET_ID", Long.toString(orcamentoVisual));
            playwrightBuilder.environment().put("PLAYWRIGHT_CHROMIUM_EXECUTABLE",
                    System.getenv().getOrDefault("CHROME_BIN", "/usr/bin/chromium"));
            Process playwright = playwrightBuilder.start();
            if (!playwright.waitFor(90, TimeUnit.SECONDS)) {
                playwright.destroyForcibly();
                throw new AssertionError("Playwright de preferências não terminou em 90 segundos.");
            }
            String playwrightLog = Files.readString(log);
            assertThat(playwright.exitValue()).as("saída do Playwright: " + playwrightLog).isZero();
            assertThat(Files.isRegularFile(screenshotDesktop)).isTrue();
            assertThat(Files.isRegularFile(screenshotMobile)).isTrue();
            assertThat(Files.isRegularFile(screenshotNotificacoes)).isTrue();
            assertThat(Files.isRegularFile(screenshotNotificacoesMobile)).isTrue();

            long contaId = jdbc.queryForObject("SELECT id FROM public.contas_portal WHERE email_normalizado=?",
                    Long.class, conta.email());
            assertThat(jdbc.queryForObject("""
                    SELECT count(*) FROM public.preferencias_portal WHERE conta_id=?
                    """, Integer.class, contaId)).isEqualTo(10);
            assertThat(jdbc.queryForObject("""
                    SELECT count(*) FROM public.preferencias_portal
                    WHERE conta_id=? AND finalidade='AGENDAMENTO' AND canal='PORTAL'
                      AND habilitada=false AND versao=1
                    """, Integer.class, contaId)).isEqualTo(1);
            assertThat(jdbc.queryForObject("""
                    SELECT count(DISTINCT versao) FROM public.preferencias_portal WHERE conta_id=?
                    """, Integer.class, contaId)).isEqualTo(1);
            Files.deleteIfExists(log);
        } finally {
            portalServer.destroy();
            if (!portalServer.waitFor(10, TimeUnit.SECONDS)) portalServer.destroyForcibly();
            if (portalServer.isAlive()) portalServer.destroyForcibly();
            if (Files.exists(log) && Files.size(log) > 0) {
                System.err.println("Log temporário do Portal Playwright preservado para diagnóstico: " + log);
            }
        }
    }

    @Test
    @Timeout(value = 300, unit = TimeUnit.SECONDS)
    @EnabledIfSystemProperty(named = "portal.playwright.enabled", matches = "true")
    void playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout() throws Exception {
        String identificador = "PW";
        PortalLinkAtivo oficina = criarVinculoAtivo(identificador);
        PortalLinkAtivo contaAlteracaoEmail = criarVinculoAtivo("PW-EMAIL-ALTERACAO");
        PortalLinkAtivo contaConfirmacaoEmail = criarVinculoAtivo("PW-EMAIL-CONFIRMADO");
        String emailDestinoSolicitado = "novo-email-e2e-" + contaAlteracaoEmail.empresaId() + "@example.invalid";
        String emailDestinoConfirmacao = "novo-confirmacao-e2e-" + System.nanoTime() + "@example.invalid";
        long contaConfirmacaoEmailId = jdbc.queryForObject(
                "SELECT id FROM contas_portal WHERE email_normalizado=?", Long.class, contaConfirmacaoEmail.email());
        String tokenConfirmacaoEmail = portalTokens.gerar();
        jdbc.update("""
                INSERT INTO tokens_conta_portal
                    (conta_id, finalidade, email_destino_normalizado, token_digest, expira_em)
                VALUES (?, 'ALTERACAO_EMAIL', ?, ?, CURRENT_TIMESTAMP + INTERVAL '30 minutes')
                """, contaConfirmacaoEmailId, emailDestinoConfirmacao, portalTokens.digest(tokenConfirmacaoEmail));
        String sessaoAnteriorEmailConfirmacao = contaConfirmacaoEmail.credencial();
        long empresaInternaCompartilhada = empresa("PW-CROSS-AUTH");
        long clienteInternoCompartilhado = cliente(empresaInternaCompartilhada, oficina.email());
        String credencialInternaMesmoEmail = login(empresaInternaCompartilhada, oficina.email(), "ADMIN");
        long veiculoId = criarVeiculo(oficina, "PW12345", "Marca Playwright", "Modelo de teste");
        String cpfInternoPortal = "000.000.000-00";
        String observacaoClienteInternaPortal = "CT_PROJ_008_CLIENTE_INTERNO_NAO_EXIBIR_" + oficina.empresaId();
        String observacaoVeiculoInternaPortal = "CT_PROJ_008_VEICULO_INTERNO_NAO_EXIBIR_" + oficina.empresaId();
        String nomeComissionadoInternoPortal = "CT_PROJ_008_COMISSIONADO_NAO_EXIBIR_" + oficina.empresaId();
        jdbc.update("""
                update public.cliente set cpf=?, observacoes_gerais=?
                where empresa_id=? and id=?
                """, cpfInternoPortal, observacaoClienteInternaPortal, oficina.empresaId(), oficina.clienteId());
        jdbc.update("""
                update public.veiculos set observacoes=?
                where empresa_id=? and cliente_id=? and id=?
                """, observacaoVeiculoInternaPortal, oficina.empresaId(), oficina.clienteId(), veiculoId);
        java.time.LocalDate dataPreferidaAgendamentoPortal = java.time.LocalDate.now(
                java.time.ZoneId.of("America/Sao_Paulo")).plusDays(3);
        String servicoAgendamentoPortal = "Revisão preventiva Playwright";
        java.time.LocalDate dataContrapropostaPortal = dataPreferidaAgendamentoPortal.plusDays(2);
        java.time.LocalDateTime expiraEmContrapropostaPortal = java.time.LocalDateTime
                .now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(3).withSecond(0).withNano(0);
        String servicoContrapropostaPortal = "Alinhamento por contraproposta Playwright";
        long pedidoContrapropostaPortal = criarPedidoPortal(oficina, json.writeValueAsString(Map.of(
                "veiculoId", veiculoId, "servicoDesejado", servicoContrapropostaPortal,
                "dataPreferida", dataPreferidaAgendamentoPortal.toString(), "periodoPreferido", "MANHA")));
        mvc.perform(post("/v1/agendamentos/solicitacoes-portal/{id}/contraproposta", pedidoContrapropostaPortal)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", oficina.empresaId()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("dataAgendamento", dataContrapropostaPortal.toString(),
                                "horaInicio", "14:00:00", "horaFim", "15:00:00",
                                "expiraEm", expiraEmContrapropostaPortal.toString()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("CONTRAPROPOSTO"))
                .andExpect(jsonPath("$.data.versao").value(1));
        int agendamentosPortalAntes = jdbc.queryForObject(
                "select count(*) from public.agd_agendamentos where empresa_id=?", Integer.class, oficina.empresaId());
        long ordemDiagnosticoPortalId = jdbc.queryForObject("""
                insert into public.ordens_servico
                    (empresa_id, numero_os, cliente_id, veiculo_id, tipo_os, valor_total, observacoes_internas)
                values (?, ?, ?, ?, 'DIAGNOSTICO', 0, 'NOTA INTERNA PLAYWRIGHT NÃO EXPOR') returning id
                """, Long.class, oficina.empresaId(), "PW-DIAG-" + oficina.empresaId(), oficina.clienteId(), veiculoId);
        long funcionarioComissionadoInternoPortalId = jdbc.queryForObject("""
                insert into public.funcionarios
                    (empresa_id, matricula, nome_completo, data_admissao, status, data_cadastro, versao)
                values (?, ?, ?, current_date, 'ATIVO', current_timestamp, 0)
                returning id
                """, Long.class, oficina.empresaId(), "CTP008-" + oficina.empresaId(), nomeComissionadoInternoPortal);
        jdbc.update("""
                insert into public.itens_os_servicos
                    (empresa_id, ordem_servico_id, descricao, quantidade, valor_unitario, valor_total, valor_final,
                     mecanico_executor_id, comissao_valor, status_execucao)
                values (?, ?, 'Serviço interno comissionado de QA', 1, 80, 80, 80, ?, 15, 'EM_EXECUCAO')
                """, oficina.empresaId(), ordemDiagnosticoPortalId, funcionarioComissionadoInternoPortalId);
        jdbc.update("update public.ordens_servico set data_promessa=null where empresa_id=? and id=?",
                oficina.empresaId(), ordemDiagnosticoPortalId);
        long diagnosticoPortalId = jdbc.queryForObject("""
                insert into public.diagnosticos
                    (empresa_id, cliente_id, veiculo_id, ordem_servico_id, data_entrada, data_diagnostico,
                     sistema_veiculo, problema_identificado, solucao_recomendada, urgencia, observacoes,
                     causa_provavel, custo_estimado, ferramentas_necessarias, codigo_erro)
                values (?, ?, ?, ?, current_timestamp, current_timestamp, 'MOTOR',
                        'Diagnóstico compartilhado pela oficina via Playwright', 'Reparo será confirmado pela oficina',
                        'MEDIA', 'SEGREDO INTERNO PLAYWRIGHT', 'CAUSA PRIVADA PLAYWRIGHT', 299.99,
                        'FERRAMENTA PRIVADA PLAYWRIGHT', 'DTCPRIVADO') returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, ordemDiagnosticoPortalId);
        long statusAguardandoAprovacao = criarStatusOs(oficina.empresaId(), "AGUARDANDO_APROVACAO");
        jdbc.update("update public.ordens_servico set status_id=? where id=? and empresa_id=?",
                statusAguardandoAprovacao, ordemDiagnosticoPortalId, oficina.empresaId());
        long propostaAguardando = criarOrcamento(oficina, veiculoId, "Orçamento pendente para andamento", false);
        jdbc.update("update public.propostas_orcamento set ordem_servico_id=? where id=? and empresa_id=?",
                ordemDiagnosticoPortalId, propostaAguardando, oficina.empresaId());
        publicarOrcamento(oficina, propostaAguardando);
        mvc.perform(put("/v1/diagnosticos/{id}/portal-publicacao", diagnosticoPortalId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.portalPublicado").value(true));
        long statusAguardandoPecas = criarStatusOs(oficina.empresaId(), "AGUARDANDO_PECAS");
        long ordemPecasPortalId = criarOsComStatus(oficina, veiculoId, "PW-PECAS-" + oficina.empresaId(), statusAguardandoPecas);
        jdbc.update("""
                insert into public.itens_os_produtos
                    (empresa_id,ordem_servico_id,descricao,quantidade,valor_unitario,valor_total,valor_final,
                     quantidade_reservada,quantidade_utilizada,aprovado_cliente,data_aprovacao_cliente)
                values (?,?,?,1,45,45,45,0,0,true,current_timestamp)
                """, oficina.empresaId(), ordemPecasPortalId, "Pastilha sintética aguardando reposição");
        long osAprovacaoSemRegistro = criarOsComStatus(oficina, veiculoId, "PW-SEM-REG-" + oficina.empresaId(),
                statusAguardandoAprovacao);
        assertThat(jdbc.queryForObject("select status_id from public.ordens_servico where id=?", Long.class,
                osAprovacaoSemRegistro)).isEqualTo(statusAguardandoAprovacao);
        long statusExecucaoPortal = criarStatusOs(oficina.empresaId(), "EM_EXECUCAO");
        long osExecucaoPortal = criarOsComStatus(oficina, veiculoId,
                "PW-EXEC-" + oficina.empresaId(), statusExecucaoPortal);
        LocalDateTime previsaoPortalAtrasada = LocalDateTime.now().minusDays(1).withSecond(0).withNano(0);
        jdbc.update("update public.ordens_servico set data_promessa=? where empresa_id=? and id=?",
                previsaoPortalAtrasada, oficina.empresaId(), osExecucaoPortal);
        long itemExecucaoPortal = criarItemServicoEmExecucao(oficina.empresaId(), osExecucaoPortal, true);
        jdbc.update("""
                insert into public.tempos_execucao
                    (empresa_id, ordem_servico_id, item_os_servico_id, tipo_tempo, data_inicio,
                     estado, segundos_ativos, trecho_inicio)
                values (?, ?, ?, 'EXECUCAO', current_timestamp - interval '18 minutes',
                        'EM_EXECUCAO', 1080, current_timestamp)
                """, oficina.empresaId(), osExecucaoPortal, itemExecucaoPortal);
        long statusCustomPortal = jdbc.queryForObject("""
                insert into public.status_os(empresa_id,nome,codigo,sistema,ativo,data_cadastro)
                values (?,'Etapa personalizada sem mapeamento','PW_CUSTOM',false,true,current_timestamp) returning id
                """, Long.class, oficina.empresaId());
        String ordemStatusCustomPortal = "PW-CUSTOM-" + oficina.empresaId();
        criarOsComStatus(oficina, veiculoId, ordemStatusCustomPortal, statusCustomPortal);
        statusOSProvisioner.provisionar(oficina.empresaId());
        long statusProntoRetiradaPortal = jdbc.queryForObject("""
                select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true
                """, Long.class, oficina.empresaId());
        long osProntoRetiradaPortal = criarOsComStatus(oficina, veiculoId,
                "PW-PRONTO-" + oficina.empresaId(), statusAguardandoPecas);
        mvc.perform(put("/v1/ordens-servico/{id}/status", osProntoRetiradaPortal)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("statusId", statusProntoRetiradaPortal, "versao", 0))))
                .andExpect(status().isOk());
        long funcionarioPatioId = jdbc.queryForObject("""
                insert into funcionarios(empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Funcionário QA recepção',current_date,'ATIVO',now(),0) returning id
                """, Long.class, oficina.empresaId(), "PWPAT" + oficina.empresaId());
        long statusPatioId = jdbc.queryForObject("""
                insert into status_os(empresa_id,nome,codigo,finaliza_os,cancela_os,ativo,data_cadastro)
                values (?,'Em andamento QA','PWPAT',false,false,true,now()) returning id
                """, Long.class, oficina.empresaId());
        java.time.LocalDateTime entradaPlanejadaPatio = java.time.LocalDateTime.now().plusDays(1).withNano(0);
        String observacaoPatioInterna = "CT_PAT_028_OBSERVACAO_INTERNA_" + oficina.empresaId();
        var atividadePatioCriada = mvc.perform(post("/v1/patio/atividades")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficina.clienteId(),
                                "veiculoId", veiculoId, "orcamentistaId", funcionarioPatioId,
                                "statusOSId", statusPatioId, "dataEntrada", entradaPlanejadaPatio,
                                "saidaPrevista", entradaPlanejadaPatio.plusHours(3),
                                "observacaoInicial", observacaoPatioInterna, "gerarOrdemServico", false))))
                .andExpect(status().isOk()).andReturn();
        long atividadePatioId = json.readTree(atividadePatioCriada.getResponse().getContentAsString())
                .path("data").path("id").asLong();
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadePatioId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        long atividadePatioAntigaId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,current_timestamp - interval '5 days',current_timestamp - interval '1 day','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioPatioId, statusPatioId);
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadePatioAntigaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        jdbc.update("update public.patio_atividade_eventos set data_cadastro=current_timestamp - interval '1 day' where empresa_id=? and atividade_id=? and tipo='RECEBIDA'",
                oficina.empresaId(), atividadePatioId);
        jdbc.update("update public.patio_atividade_eventos set data_cadastro=current_timestamp - interval '2 days' where empresa_id=? and atividade_id=? and tipo='RECEBIDA'",
                oficina.empresaId(), atividadePatioAntigaId);
        long osEntregaHistoricoId = criarOsComStatus(oficina, veiculoId,
                "PW30E-" + oficina.empresaId(), statusProntoRetiradaPortal);
        long atividadeEntregaHistoricoId = jdbc.queryForObject("""
                insert into public.patio_atividades
                    (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,ordem_servico_id,
                     data_entrada,saida_prevista,estado)
                values (?,?,?,?,?,?,current_timestamp,current_timestamp + interval '1 day','ATIVA')
                returning id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), veiculoId, funcionarioPatioId,
                statusPatioId, osEntregaHistoricoId);
        mvc.perform(put("/v1/patio/atividades/{id}/recepcao", atividadeEntregaHistoricoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        mvc.perform(put("/v1/patio/atividades/{id}/entrega", atividadeEntregaHistoricoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        String emailProprietarioAnterior = "proprietario-anterior-" + oficina.empresaId() + "@example.invalid";
        String nomeProprietarioAnterior = "Dono anterior reservado " + oficina.empresaId();
        long clienteAnteriorId = cliente(oficina.empresaId(), emailProprietarioAnterior);
        jdbc.update("update cliente set nome_completo=? where id=?", nomeProprietarioAnterior, clienteAnteriorId);
        long usuarioResponsavelId = usuarios.findByEmailIgnoreCaseAndEmpresaId(
                "admin-pw-" + oficina.empresaId() + "@example.invalid", oficina.empresaId())
                .orElseThrow().getId();
        jdbc.update("""
                insert into historico_proprietarios_veiculos
                    (empresa_id, veiculo_id, cliente_anterior_id, cliente_novo_id, usuario_responsavel_id)
                values (?, ?, ?, ?, ?)
                """, oficina.empresaId(), veiculoId, clienteAnteriorId, oficina.clienteId(), usuarioResponsavelId);
        String observacaoInternaCatalogo = "CTISO011_INTERNO_NAO_EXIBIR_" + oficina.empresaId();
        BigDecimal custoInternoCatalogo = new BigDecimal("37.41");
        long orcamentoId = criarOrcamento(oficina, veiculoId, "Serviço de teste Playwright", false);
        long servicoCatalogoPortalId = jdbc.queryForObject("""
                insert into servicos(id, empresa_id, nome, preco_base, custo, instrucoes_execucao,
                                     ativo, data_cadastro, data_atualizacao)
                values (nextval('public.servicos_id_seq'), ?, 'Serviço catálogo Portal', 62.00, ?, ?, true, now(), now())
                returning id
                """, Long.class, oficina.empresaId(), custoInternoCatalogo, observacaoInternaCatalogo);
        mvc.perform(post("/v1/propostas-orcamento/{id}/itens", orcamentoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("tipoItem", "SERVICO", "servicoId", servicoCatalogoPortalId,
                                "temporario", false, "quantidade", BigDecimal.ONE,
                                "descontoPercentual", BigDecimal.ZERO, "descontoValor", BigDecimal.ZERO,
                                "tempoPrevistoMinutos", 30))))
                .andExpect(status().isCreated());
        long orcamentoParcialPortalId = criarOrcamento(oficina, veiculoId,
                "Orçamento para decisão parcial Playwright", false);
        mvc.perform(post("/v1/propostas-orcamento/{id}/itens", orcamentoParcialPortalId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("tipoItem", "SERVICO", "servicoId", servicoCatalogoPortalId,
                                "temporario", false, "quantidade", BigDecimal.ONE,
                                "descontoPercentual", BigDecimal.ZERO, "descontoValor", BigDecimal.ZERO,
                                "tempoPrevistoMinutos", 30))))
                .andExpect(status().isCreated());
        publicarOrcamento(oficina, orcamentoParcialPortalId);
        List<Long> itensOrcamentoParcialPortal = jdbc.query(
                "select id from itens_proposta_orcamento where proposta_id=? order by ordem, id",
                (rs, row) -> rs.getLong("id"), orcamentoParcialPortalId);
        assertThat(itensOrcamentoParcialPortal).hasSize(2);
        assertThat(jdbc.queryForObject("select custo from servicos where id=?", BigDecimal.class, servicoCatalogoPortalId))
                .isEqualByComparingTo(custoInternoCatalogo);
        assertThat(jdbc.queryForObject("select instrucoes_execucao from servicos where id=?", String.class,
                servicoCatalogoPortalId)).isEqualTo(observacaoInternaCatalogo);
        publicarOrcamento(oficina, orcamentoId);
        long revisaoLegadaSemPdfId = jdbc.queryForObject("""
                INSERT INTO public.propostas_orcamento_revisoes
                    (proposta_id, empresa_id, numero_revisao, publicado_em, expira_em, snapshot, snapshot_sha256)
                SELECT proposta_id, empresa_id, 999, publicado_em, expira_em, snapshot, snapshot_sha256
                FROM public.propostas_orcamento_revisoes
                WHERE proposta_id=? AND numero_revisao=1
                RETURNING id
                """, Long.class, orcamentoId);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.propostas_orcamento_documentos
                WHERE revisao_id=? AND tipo='ORCAMENTO_PUBLICADO'
                """, Integer.class, revisaoLegadaSemPdfId)).isZero();
        long clienteTerceiroMesmoTenantId = cliente(oficina.empresaId(),
                "terceiro-doc-" + oficina.empresaId() + "@example.invalid");
        PortalLinkAtivo terceiroMesmoTenant = new PortalLinkAtivo(oficina.empresaId(),
                clienteTerceiroMesmoTenantId, oficina.vinculoId(), oficina.email(), oficina.senha(),
                oficina.credencial(), oficina.adminInterno());
        long veiculoTerceiroMesmoTenantId = criarVeiculo(terceiroMesmoTenant, "PW54321",
                "Marca Privada", "Modelo de terceiro");
        long propostaTerceiroMesmoTenantId = criarOrcamento(terceiroMesmoTenant,
                veiculoTerceiroMesmoTenantId, "Artefato de outro cliente na mesma oficina", true);
        long revisaoTerceiroMesmoTenantId = jdbc.queryForObject("""
                SELECT id FROM public.propostas_orcamento_revisoes
                WHERE proposta_id=? AND numero_revisao=1
                """, Long.class, propostaTerceiroMesmoTenantId);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM public.propostas_orcamento_documentos
                WHERE revisao_id=? AND tipo='ORCAMENTO_PUBLICADO' AND tamanho_bytes > 0
                """, Integer.class, revisaoTerceiroMesmoTenantId)).isEqualTo(1);
        mvc.perform(get("/v1/portal/documentos/revisoes/{revisaoId}/pdf", revisaoLegadaSemPdfId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isNotFound());
        var detalheApiPortal = mvc.perform(get("/v1/portal/orcamentos/{id}", orcamentoId)
                        .header("Authorization", "Bearer " + oficina.credencial())
                        .header("X-Portal-Vinculo", oficina.vinculoId()))
                .andExpect(status().isOk()).andReturn();
        String jsonDetalheApiPortal = detalheApiPortal.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(jsonDetalheApiPortal).doesNotContain(observacaoInternaCatalogo, "37.41", "\"custo\"",
                "instrucoesExecucao", "observacoesInternas", "precoCusto");
        List<Long> itensOrcamentoPortal = jdbc.query(
                "select id from itens_proposta_orcamento where proposta_id=? order by ordem, id",
                (rs, row) -> rs.getLong("id"), orcamentoId);
        List<Map<String, Object>> itensDecisaoNaoAutorizada = itensOrcamentoPortal.stream()
                .map(itemId -> Map.<String, Object>of("itemId", itemId, "decisao", "APROVAR")).toList();
        String payloadDecisaoValido = json.writeValueAsString(Map.of("numeroRevisao", 1,
                "itens", itensDecisaoNaoAutorizada));
        mvc.perform(post("/v1/portal/orcamentos/{id}/decisao", orcamentoId)
                        .header("X-Portal-Vinculo", oficina.vinculoId())
                        .header("Idempotency-Key", "portal-unauthenticated-01")
                        .contentType(MediaType.APPLICATION_JSON).content(payloadDecisaoValido))
                .andExpect(status().isUnauthorized());
        assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                Integer.class, orcamentoId)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from itens_proposta_orcamento where proposta_id=? and resposta_cliente <> 'PENDENTE'",
                Integer.class, orcamentoId)).isZero();
        assertThat(jdbc.queryForObject("select status from propostas_orcamento where id=?", String.class, orcamentoId))
                .isEqualTo("ENVIADO");
        long orcamentoEmRevisaoId = criarOrcamento(oficina, veiculoId, "Revisão em andamento Playwright", true);
        mvc.perform(post("/v1/propostas-orcamento/{id}/revisar", orcamentoEmRevisaoId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("EM_REVISAO"));
        long empresaConvite = empresa("PW-CONVITE");
        long clienteConvite = cliente(empresaConvite, oficina.email());
        String adminConvite = login(empresaConvite, "admin-convite-pw-" + empresaConvite + "@example.invalid", "ADMIN");
        String vinculoConvite = emitirConvite(adminConvite, empresaConvite, clienteConvite, oficina.email());
        String tokenConvite = tokenOutbox(Long.parseLong(vinculoConvite));
        String placaOficinaA = "PW12345";
        String placaOficinaB = "PWB" + Long.toString(empresaConvite, 36).toUpperCase();
        String placaOficinaB2 = "PW2B" + Long.toString(empresaConvite, 36).toUpperCase();
        PortalLinkAtivo oficinaBPortal = new PortalLinkAtivo(empresaConvite, clienteConvite, vinculoConvite,
                oficina.email(), oficina.senha(), oficina.credencial(), adminConvite);
        String placaKmSemMedicao = "KMA0B00";
        String placaKmZeroMedida = "KMA0B01";
        assertThat(jdbc.update("""
                update veiculos
                set proxima_revisao_km=20000, proxima_revisao_data=DATE '2027-05-01'
                where id=? and empresa_id=? and cliente_id=?
                """, veiculoId, oficina.empresaId(), oficina.clienteId())).isEqualTo(1);
        long veiculoOficinaBId = criarVeiculo(oficinaBPortal, placaOficinaB, "Marca Escritório B", "Modelo Escritório B");
        long veiculoOficinaB2Id = criarVeiculo(oficinaBPortal, placaOficinaB2, "Marca Escritório B", "Segundo veículo B");
        statusOSProvisioner.provisionar(empresaConvite);
        long statusProntoRetiradaB = jdbc.queryForObject(
                "select id from public.status_os where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true",
                Long.class, empresaConvite);
        String numeroOrdemServicoB = "PW-AB-SERVICO-" + empresaConvite;
        long ordemServicoBId = criarOsComStatus(oficinaBPortal, veiculoOficinaBId, numeroOrdemServicoB, statusProntoRetiradaB);
        String diagnosticoPublicadoB = "Diagnóstico público isolado da oficina B " + empresaConvite;
        long diagnosticoOficinaBId = jdbc.queryForObject("""
                insert into public.diagnosticos
                    (empresa_id, cliente_id, veiculo_id, ordem_servico_id, data_entrada, data_diagnostico,
                     sistema_veiculo, problema_identificado, solucao_recomendada, urgencia, observacoes,
                     causa_provavel, custo_estimado, ferramentas_necessarias, codigo_erro)
                values (?, ?, ?, ?, current_timestamp, current_timestamp, 'MOTOR', ?,
                        'Reparo de diagnóstico sintético da oficina B', 'MEDIA', 'Observação pública de teste A/B',
                        'Causa sintética da oficina B', 125.00, 'Ferramenta sintética', 'CTOPS003B')
                returning id
                """, Long.class, empresaConvite, clienteConvite, veiculoOficinaBId, ordemServicoBId,
                diagnosticoPublicadoB);
        mvc.perform(put("/v1/diagnosticos/{id}/portal-publicacao", diagnosticoOficinaBId)
                        .header("Authorization", "Bearer " + oficinaBPortal.adminInterno())
                        .header("X-Tenant-Id", Long.toString(empresaConvite))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"publicado\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.portalPublicado").value(true));
        long orcamentoOficinaBId = criarOrcamento(oficinaBPortal, veiculoOficinaBId,
                "Orçamento sintético isolado da oficina B " + empresaConvite, true);
        String numeroOrcamentoOficinaB = jdbc.queryForObject(
                "select numero_proposta from public.propostas_orcamento where id=?", String.class, orcamentoOficinaBId);
        String emailIdentidadeDiferente = "outra-identidade-pw-" + empresaConvite + "@example.invalid";
        String senhaIdentidadeDiferente = "frase externa de identidade diferente 2026";
        jdbc.update("""
                insert into contas_portal(email_normalizado,nome,senha_hash,estado,email_verificado_em)
                values (?, 'Outra identidade Playwright', ?, 'ATIVA', current_timestamp)
                """, emailIdentidadeDiferente, senhaPortal.encode(senhaIdentidadeDiferente));
        long empresaSemConvite = empresa("PW-SEM-CONVITE");
        String emailSemConvite = "cliente-sem-convite-" + empresaSemConvite + "@example.invalid";
        long clienteSemConvite = cliente(empresaSemConvite, emailSemConvite);
        String senhaSemConvite = "frase externa sem convite para Portal 2026";
        jdbc.update("""
                insert into contas_portal(email_normalizado,nome,senha_hash,estado,email_verificado_em)
                values (?, 'Cliente sem convite', ?, 'ATIVA', current_timestamp)
                """, emailSemConvite, senhaPortal.encode(senhaSemConvite));
        String emailAtivacaoConcorrente = "cliente-ativacao-concorrente-pw@example.invalid";
        long empresaAtivacaoA = empresa("PW-ATIVACAO-A");
        long clienteAtivacaoA = cliente(empresaAtivacaoA, emailAtivacaoConcorrente);
        String adminAtivacaoA = login(empresaAtivacaoA, "admin-ativacao-a-" + empresaAtivacaoA + "@example.invalid", "ADMIN");
        String vinculoAtivacaoA = emitirConvite(adminAtivacaoA, empresaAtivacaoA, clienteAtivacaoA, emailAtivacaoConcorrente);
        String tokenAtivacaoA = tokenOutbox(Long.parseLong(vinculoAtivacaoA));
        long empresaAtivacaoB = empresa("PW-ATIVACAO-B");
        long clienteAtivacaoB = cliente(empresaAtivacaoB, emailAtivacaoConcorrente);
        String adminAtivacaoB = login(empresaAtivacaoB, "admin-ativacao-b-" + empresaAtivacaoB + "@example.invalid", "ADMIN");
        String vinculoAtivacaoB = emitirConvite(adminAtivacaoB, empresaAtivacaoB, clienteAtivacaoB, emailAtivacaoConcorrente);
        String tokenAtivacaoB = tokenOutbox(Long.parseLong(vinculoAtivacaoB));
        String emailRecuperacao = oficina.email();
        String senhaRecuperada = "nova frase recuperada do Portal 2026";
        String emailRecuperacaoInexistente = "sem-conta-recuperacao@example.invalid";
        String tokenRecuperacaoValido = portalTokens.gerar();
        String tokenRecuperacaoExpirado = portalTokens.gerar();
        String tokenOutraFinalidade = portalTokens.gerar();
        long contaRecuperacaoId = jdbc.queryForObject(
                "select id from contas_portal where email_normalizado=?", Long.class, emailRecuperacao);
        String senhaHashOriginal = jdbc.queryForObject(
                "select senha_hash from contas_portal where id=?", String.class, contaRecuperacaoId);
        String sessaoAnteriorRecuperacao = loginPortal(emailRecuperacao, oficina.senha());
        jdbc.update("""
                insert into tokens_conta_portal(conta_id,finalidade,email_destino_normalizado,token_digest,criado_em,expira_em)
                values (?,'RECUPERACAO',null,?,current_timestamp,current_timestamp + interval '30 minutes'),
                       (?,'RECUPERACAO',null,?,current_timestamp - interval '2 minutes',current_timestamp - interval '1 minute'),
                       (?,'ALTERACAO_EMAIL',?, ?,current_timestamp,current_timestamp + interval '30 minutes')
                """, contaRecuperacaoId, portalTokens.digest(tokenRecuperacaoValido),
                contaRecuperacaoId, portalTokens.digest(tokenRecuperacaoExpirado),
                contaRecuperacaoId, "novo-email-" + contaRecuperacaoId + "@example.invalid",
                portalTokens.digest(tokenOutraFinalidade));
        assertThat(jdbc.queryForObject("select count(*) from tokens_conta_portal where conta_id=? and finalidade='RECUPERACAO' and token_digest=? and expira_em > current_timestamp",
                Integer.class, contaRecuperacaoId, portalTokens.digest(tokenRecuperacaoValido))).isEqualTo(1);
        String emailLimiteTentativas = "portal-rate-limit-" + System.nanoTime() + "@example.invalid";
        String senhaLimiteTentativas = "senha correta apos limite de tentativas 2026";
        long contaLimiteTentativasId = jdbc.queryForObject("""
                insert into contas_portal(email_normalizado,nome,senha_hash,estado,email_verificado_em)
                values (?, 'Cliente Portal limite QA', ?, 'ATIVA', current_timestamp)
                returning id
                """, Long.class, emailLimiteTentativas, senhaPortal.encode(senhaLimiteTentativas));
        String emailRespostaNeutra = "portal-neutral-response-" + System.nanoTime() + "@example.invalid";
        String emailRespostaNeutraInexistente = "portal-neutral-missing-" + System.nanoTime() + "@example.invalid";
        long contaRespostaNeutraId = jdbc.queryForObject("""
                insert into contas_portal(email_normalizado,nome,senha_hash,estado,email_verificado_em)
                values (?, 'Cliente Portal resposta neutra QA', ?, 'ATIVA', current_timestamp)
                returning id
                """, Long.class, emailRespostaNeutra, senhaPortal.encode(senhaLimiteTentativas));
        String emailRecuperacaoApi = "cliente-reset-api-" + System.nanoTime() + "@example.invalid";
        jdbc.update("""
                insert into contas_portal(email_normalizado,nome,senha_hash,estado,email_verificado_em)
                values (?, 'Cliente reset API', ?, 'ATIVA', current_timestamp)
                """, emailRecuperacaoApi, senhaPortal.encode("senha original do reset API 2026"));
        long contaRecuperacaoApiId = jdbc.queryForObject(
                "select id from contas_portal where email_normalizado=?", Long.class, emailRecuperacaoApi);
        String tokenRecuperacaoApi = portalTokens.gerar();
        jdbc.update("""
                insert into tokens_conta_portal(conta_id,finalidade,token_digest,expira_em)
                values (?,'RECUPERACAO',?,current_timestamp + interval '30 minutes')
                """, contaRecuperacaoApiId, portalTokens.digest(tokenRecuperacaoApi));
        String senhaApiRedefinida = "senha nova de reset API 2026 com frase";
        mvc.perform(post("/v1/portal/auth/redefinir").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", tokenRecuperacaoApi,
                                "novaSenha", senhaApiRedefinida))))
                .andExpect(status().isNoContent());
        assertThat(senhaPortal.matches(senhaApiRedefinida, jdbc.queryForObject(
                "select senha_hash from contas_portal where id=?", String.class, contaRecuperacaoApiId))).isTrue();

        Path diretorio = Path.of("").toAbsolutePath().normalize();
        Path repositorio = Files.exists(diretorio.resolve("PortalCliente")) ? diretorio : diretorio.getParent();
        Path portal = repositorio.resolve("PortalCliente");
        Path frontend = repositorio.resolve("FrontEnd");
        Path executor = frontend.resolve("playwright/portal-auth-real-smoke.cjs");
        Path rateLimitExecutor = frontend.resolve("playwright/portal-rate-limit-smoke.cjs");
        Path neutralResponseExecutor = frontend.resolve("playwright/portal-neutral-response-smoke.cjs");
        Path csrfExecutor = frontend.resolve("playwright/portal-csrf-smoke.cjs");
        Path rateLimitScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-login-rate-limit.png");
        Path neutralResponseScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-login-resposta-neutra.png");
        Path screenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-auth-real.png");
        Path mobileScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-qa-006-mobile-390.png");
        Path zoomScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-qa-006-zoom-200-640.png");
        Path quoteScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-orcamentos-real.png");
        Path reviewQuoteScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-orcamento-em-revisao.png");
        Path inviteScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-convite-identidade-real.png");
        Path noInviteScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-sem-convite-real.png");
        Path concurrentActivationScreenshotA = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ativacao-concorrente-a.png");
        Path concurrentActivationScreenshotB = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ativacao-concorrente-b.png");
        Path recoveryExpiredScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-recuperacao-expirada.png");
        Path recoverySuccessScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-senha-redefinida.png");
        Path recoveryReplayScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-recuperacao-reutilizada.png");
        Path recoveryScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-recuperacao-resposta-neutra.png");
        Path emailChangeScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-alteracao-email-reautenticacao.png");
        Path emailConfirmedScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-alteracao-email-confirmada.png");
        Path officeSwitchClearedScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-troca-oficina-contexto-limpo.png");
        Path officeSwitchResultScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-troca-oficina-oficina-b.png");
        Path officeTabsScreenshotA = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-abas-concorrentes-oficina-a.png");
        Path officeTabsScreenshotB = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-abas-concorrentes-oficina-b.png");
        Path officeAbEvidenceDirectory = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/ct-ops-003");
        Path mileageScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-quilometragem-zero-sem-medicao.png");
        Path internalPrivacyScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-proj-008-dados-internos-ausentes.png");
        Path previousOwnerScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-proprietario-anterior-nao-exposto.png");
        Path patioReceptionScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-patio-recepcao-real.png");
        Path appointmentRequestScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-agendamento-pedido-contraproposta-real.png");
        Path appointmentCounterproposalPendingScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-agendamento-contraproposta-pendente.png");
        Path appointmentCounterproposalScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-agendamento-contraproposta-aceita.png");
        Path patioDeliveryScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-pat-030-entrega-real.png");
        Path patioMobileDeliveryScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-pat-032-mobile-entrega.png");
        Path patioPrivateMediaScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-pat-022-midias-internas-nao-expostas.png");
        Path patioPublishedMediaScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-pat-023-midia-publicada-autorizada.png");
        Path serviceDiagnosisScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-servicos-diagnostico-publicado.png");
        Path serviceStatusScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-servicos-andamento-validado.png");
        Path privateQuoteFieldsScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-custos-observacoes-internas-nao-expostos.png");
        Path receiptScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-orcamento-recibo-real.png");
        Path receiptPdf = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-orcamento-recibo-real.pdf");
        Path documentsScreenshot = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-doc-001-filtros.png");
        Path documentsPdf = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-doc-001-comprovante.pdf");
        Path documentsVersionPdf = repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-doc-002-versao-original.pdf");
        Files.createDirectories(screenshot.getParent());

        int frontendPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            frontendPort = socket.getLocalPort();
        }
        Path log = Files.createTempFile("portal-next-e2e-", ".log");
        String nextBin = portal.resolve("node_modules/next/dist/bin/next").toString();
        ProcessBuilder buildBuilder = new ProcessBuilder("node", nextBin, "build")
                .directory(portal.toFile())
                .redirectErrorStream(true)
                .redirectOutput(log.toFile());
        buildBuilder.environment().put("NEXT_TELEMETRY_DISABLED", "1");
        buildBuilder.environment().put("PORTAL_E2E_ISOLATED_BUILD", "true");
        Process build = buildBuilder.start();
        boolean buildTerminado = build.waitFor(180, TimeUnit.SECONDS);
        if (!buildTerminado) {
            build.destroyForcibly();
            throw new AssertionError("Build isolado do Portal não terminou em 180 segundos.");
        }
        if (build.exitValue() != 0) throw new AssertionError("Build isolado do Portal falhou: " + Files.readString(log));

        ProcessBuilder portalServerBuilder = new ProcessBuilder("node", nextBin,
                "start", "--hostname", "127.0.0.1", "--port", Integer.toString(frontendPort))
                .directory(portal.toFile())
                .redirectErrorStream(true)
                .redirectOutput(ProcessBuilder.Redirect.appendTo(log.toFile()));
        portalServerBuilder.environment().put("PORTAL_BACKEND_URL", "http://127.0.0.1:" + serverPort);
        portalServerBuilder.environment().put("NEXT_TELEMETRY_DISABLED", "1");
        portalServerBuilder.environment().put("PORTAL_E2E_ISOLATED_BUILD", "true");
        portalServerBuilder.environment().put("PORTAL_E2E_LOCAL_HTTP", "true");
        Process portalServer = portalServerBuilder.start();
        long patioPrivateMediaId = -1L;
        long patioPublishedMediaId = -1L;
        try {
            aguardarPortalPronto(portalServer, frontendPort, log);
            jdbc.update("delete from tentativas_portal where finalidade in ('LOGIN', 'RECUPERACAO')");
            ProcessBuilder rateLimitBuilder = new ProcessBuilder("node", rateLimitExecutor.toString())
                    .directory(frontend.toFile())
                    .redirectErrorStream(true);
            rateLimitBuilder.environment().put("PORTAL_E2E_BASE_URL", "http://127.0.0.1:" + frontendPort);
            rateLimitBuilder.environment().put("PORTAL_E2E_RATE_LIMIT_EMAIL", emailLimiteTentativas);
            rateLimitBuilder.environment().put("PORTAL_E2E_RATE_LIMIT_PASSWORD", senhaLimiteTentativas);
            rateLimitBuilder.environment().put("PORTAL_E2E_RATE_LIMIT_WRONG_PASSWORD", senhaLimiteTentativas + "-incorreta");
            rateLimitBuilder.environment().put("PORTAL_E2E_RATE_LIMIT_SCREENSHOT", rateLimitScreenshot.toString());
            Process rateLimitSmoke = rateLimitBuilder.start();
            if (!rateLimitSmoke.waitFor(30, TimeUnit.SECONDS)) {
                rateLimitSmoke.destroyForcibly();
                throw new AssertionError("Playwright de limite de tentativas não terminou em 30 segundos.");
            }
            String rateLimitOutput = new String(rateLimitSmoke.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            assertThat(rateLimitSmoke.exitValue()).as("saída Playwright rate limit: " + rateLimitOutput).isZero();
            assertThat(Files.exists(rateLimitScreenshot)).isTrue();
            String digestLoginEmail = portalTokens.hmac("LOGIN_EMAIL", emailLimiteTentativas);
            String digestLoginIp = portalTokens.hmac("LOGIN_IP", "127.0.0.1");
            for (String digest : List.of(digestLoginEmail, digestLoginIp)) {
                assertThat(jdbc.queryForObject("select tentativas from tentativas_portal where finalidade='LOGIN' and sujeito_digest=?",
                        Integer.class, digest)).isEqualTo(5);
                assertThat(jdbc.queryForObject("select bloqueada_ate > current_timestamp from tentativas_portal where finalidade='LOGIN' and sujeito_digest=?",
                        Boolean.class, digest)).isTrue();
            }
            assertThat(jdbc.queryForObject("select count(*) from sessoes_portal where conta_id=?",
                    Integer.class, contaLimiteTentativasId)).isZero();
            String digestRecuperacaoEmail = portalTokens.hmac("RECUPERACAO_EMAIL", emailLimiteTentativas);
            String digestRecuperacaoIp = portalTokens.hmac("RECUPERACAO_IP", "127.0.0.1");
            for (String digest : List.of(digestRecuperacaoEmail, digestRecuperacaoIp)) {
                assertThat(jdbc.queryForObject("select tentativas from tentativas_portal where finalidade='RECUPERACAO' and sujeito_digest=?",
                        Integer.class, digest)).isEqualTo(4);
                assertThat(jdbc.queryForObject("select bloqueada_ate > current_timestamp from tentativas_portal where finalidade='RECUPERACAO' and sujeito_digest=?",
                        Boolean.class, digest)).isTrue();
            }
            assertThat(jdbc.queryForObject("select count(*) from tokens_conta_portal where conta_id=? and finalidade='RECUPERACAO'",
                    Integer.class, contaLimiteTentativasId)).isEqualTo(3);
            assertThat(jdbc.queryForObject("select count(*) from outbox_portal where tipo_evento='RECUPERACAO_CONTA_PORTAL' and destinatario_digest=?",
                    Integer.class, portalTokens.hmac("OUTBOX_DESTINATARIO", emailLimiteTentativas))).isEqualTo(3);
            jdbc.update("delete from tentativas_portal where finalidade in ('LOGIN', 'RECUPERACAO')");
            ProcessBuilder neutralResponseBuilder = new ProcessBuilder("node", neutralResponseExecutor.toString())
                    .directory(frontend.toFile())
                    .redirectErrorStream(true);
            neutralResponseBuilder.environment().put("PORTAL_E2E_BASE_URL", "http://127.0.0.1:" + frontendPort);
            neutralResponseBuilder.environment().put("PORTAL_E2E_NEUTRAL_EMAIL", emailRespostaNeutra);
            neutralResponseBuilder.environment().put("PORTAL_E2E_NEUTRAL_UNKNOWN_EMAIL", emailRespostaNeutraInexistente);
            neutralResponseBuilder.environment().put("PORTAL_E2E_NEUTRAL_WRONG_PASSWORD", senhaLimiteTentativas + "-incorreta");
            neutralResponseBuilder.environment().put("PORTAL_E2E_NEUTRAL_SCREENSHOT", neutralResponseScreenshot.toString());
            Process neutralResponseSmoke = neutralResponseBuilder.start();
            if (!neutralResponseSmoke.waitFor(30, TimeUnit.SECONDS)) {
                neutralResponseSmoke.destroyForcibly();
                throw new AssertionError("Playwright de respostas neutras não terminou em 30 segundos.");
            }
            String neutralResponseOutput = new String(neutralResponseSmoke.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            assertThat(neutralResponseSmoke.exitValue()).as("saída Playwright neutral response: " + neutralResponseOutput).isZero();
            assertThat(Files.exists(neutralResponseScreenshot)).isTrue();
            for (String digest : List.of(portalTokens.hmac("LOGIN_EMAIL", emailRespostaNeutra),
                    portalTokens.hmac("LOGIN_EMAIL", emailRespostaNeutraInexistente))) {
                assertThat(jdbc.queryForObject("select tentativas from tentativas_portal where finalidade='LOGIN' and sujeito_digest=?",
                        Integer.class, digest)).isEqualTo(1);
            }
            assertThat(jdbc.queryForObject("select tentativas from tentativas_portal where finalidade='LOGIN' and sujeito_digest=?",
                    Integer.class, portalTokens.hmac("LOGIN_IP", "127.0.0.1"))).isEqualTo(2);
            assertThat(jdbc.queryForObject("select count(*) from sessoes_portal where conta_id=?",
                    Integer.class, contaRespostaNeutraId)).isZero();
            for (String digest : List.of(portalTokens.hmac("RECUPERACAO_EMAIL", emailRespostaNeutra),
                    portalTokens.hmac("RECUPERACAO_EMAIL", emailRespostaNeutraInexistente))) {
                assertThat(jdbc.queryForObject("select tentativas from tentativas_portal where finalidade='RECUPERACAO' and sujeito_digest=?",
                        Integer.class, digest)).isEqualTo(1);
            }
            assertThat(jdbc.queryForObject("select tentativas from tentativas_portal where finalidade='RECUPERACAO' and sujeito_digest=?",
                    Integer.class, portalTokens.hmac("RECUPERACAO_IP", "127.0.0.1"))).isEqualTo(2);
            assertThat(jdbc.queryForObject("select count(*) from tokens_conta_portal where conta_id=? and finalidade='RECUPERACAO'",
                    Integer.class, contaRespostaNeutraId)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from outbox_portal where tipo_evento='RECUPERACAO_CONTA_PORTAL' and destinatario_digest=?",
                    Integer.class, portalTokens.hmac("OUTBOX_DESTINATARIO", emailRespostaNeutra))).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from outbox_portal where tipo_evento='RECUPERACAO_CONTA_PORTAL' and destinatario_digest=?",
                    Integer.class, portalTokens.hmac("OUTBOX_DESTINATARIO", emailRespostaNeutraInexistente))).isZero();
            jdbc.update("delete from tentativas_portal where finalidade in ('LOGIN', 'RECUPERACAO')");
            long csrfSessionsBefore = jdbc.queryForObject("select count(*) from sessoes_portal", Long.class);
            long csrfOfficeSessionsBefore = jdbc.queryForObject("""
                    select count(*) from sessoes_portal s join contas_portal c on c.id=s.conta_id
                    where c.email_normalizado=? and s.revogada_em is null
                    """, Long.class, oficina.email());
            long csrfAccountsBefore = jdbc.queryForObject("select count(*) from contas_portal", Long.class);
            long csrfTokensBefore = jdbc.queryForObject("select count(*) from tokens_conta_portal", Long.class);
            long csrfOutboxBefore = jdbc.queryForObject("select count(*) from outbox_portal", Long.class);
            long csrfLinksBefore = jdbc.queryForObject("select count(*) from vinculos_portal", Long.class);
            long csrfProposalDecisionsBefore = jdbc.queryForObject(
                    "select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?", Long.class, orcamentoId);
            String csrfProposalStatusBefore = jdbc.queryForObject(
                    "select status from propostas_orcamento where id=?", String.class, orcamentoId);
            int csrfPendingItemsBefore = jdbc.queryForObject(
                    "select count(*) from itens_proposta_orcamento where proposta_id=? and resposta_cliente='PENDENTE'",
                    Integer.class, orcamentoId);
            String csrfOfficeEmailBefore = jdbc.queryForObject(
                    "select email_normalizado from contas_portal where email_normalizado=?", String.class, oficina.email());
            String csrfConfirmationEmailBefore = jdbc.queryForObject(
                    "select email_normalizado from contas_portal where id=?", String.class, contaConfirmacaoEmailId);
            String csrfInviteStateBefore = jdbc.queryForObject(
                    "select estado from vinculos_portal where id=?", String.class, Long.parseLong(vinculoConvite));
            String csrfActivationStateBefore = jdbc.queryForObject(
                    "select estado from vinculos_portal where id=?", String.class, Long.parseLong(vinculoAtivacaoA));
            int csrfRecoveryTokenActiveBefore = jdbc.queryForObject("""
                    select count(*) from tokens_conta_portal
                    where token_digest=? and consumido_em is null and revogado_em is null
                    """, Integer.class, portalTokens.digest(tokenRecuperacaoValido));
            int csrfEmailTokenActiveBefore = jdbc.queryForObject("""
                    select count(*) from tokens_conta_portal
                    where token_digest=? and consumido_em is null and revogado_em is null
                    """, Integer.class, portalTokens.digest(tokenConfirmacaoEmail));
            ProcessBuilder csrfBuilder = new ProcessBuilder("node", csrfExecutor.toString())
                    .directory(frontend.toFile())
                    .redirectErrorStream(true);
            csrfBuilder.environment().put("PORTAL_E2E_BASE_URL", "http://127.0.0.1:" + frontendPort);
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_EMAIL", oficina.email());
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_PASSWORD", oficina.senha());
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_LOGIN_ATTACK_EMAIL", emailRespostaNeutra);
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_LOGIN_ATTACK_PASSWORD", senhaLimiteTentativas);
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_RECOVERY_EMAIL", emailRespostaNeutra);
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_OFFICE_LINK_ID", oficina.vinculoId());
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_QUOTE_ID", Long.toString(orcamentoId));
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_ITEM_IDS",
                    String.join(",", itensOrcamentoPortal.stream().map(String::valueOf).toList()));
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_INVITE_TOKEN", tokenConvite);
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_ACTIVATION_TOKEN", tokenAtivacaoA);
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_RESET_TOKEN", tokenRecuperacaoValido);
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_EMAIL_CONFIRM_TOKEN", tokenConfirmacaoEmail);
            csrfBuilder.environment().put("PORTAL_E2E_CSRF_QUOTE_REVISION", "1");
            Process csrfSmoke = csrfBuilder.start();
            if (!csrfSmoke.waitFor(45, TimeUnit.SECONDS)) {
                csrfSmoke.destroyForcibly();
                throw new AssertionError("Playwright de rejeição CSRF não terminou em 45 segundos.");
            }
            String csrfOutput = new String(csrfSmoke.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            assertThat(csrfSmoke.exitValue()).as("saída Playwright CSRF: " + csrfOutput).isZero();
            assertThat(jdbc.queryForObject("select count(*) from sessoes_portal", Long.class)).isEqualTo(csrfSessionsBefore + 1);
            assertThat(jdbc.queryForObject("""
                    select count(*) from sessoes_portal s join contas_portal c on c.id=s.conta_id
                    where c.email_normalizado=? and s.revogada_em is null
                    """, Long.class, oficina.email())).isEqualTo(csrfOfficeSessionsBefore + 1);
            assertThat(jdbc.queryForObject("select count(*) from sessoes_portal where conta_id=?",
                    Long.class, contaRespostaNeutraId)).isZero();
            assertThat(jdbc.queryForObject("select count(*) from contas_portal", Long.class)).isEqualTo(csrfAccountsBefore);
            assertThat(jdbc.queryForObject("select count(*) from tokens_conta_portal", Long.class)).isEqualTo(csrfTokensBefore);
            assertThat(jdbc.queryForObject("select count(*) from outbox_portal", Long.class)).isEqualTo(csrfOutboxBefore);
            assertThat(jdbc.queryForObject("select count(*) from vinculos_portal", Long.class)).isEqualTo(csrfLinksBefore);
            assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                    Long.class, orcamentoId)).isEqualTo(csrfProposalDecisionsBefore);
            assertThat(jdbc.queryForObject("select status from propostas_orcamento where id=?",
                    String.class, orcamentoId)).isEqualTo(csrfProposalStatusBefore);
            assertThat(jdbc.queryForObject("select count(*) from itens_proposta_orcamento where proposta_id=? and resposta_cliente='PENDENTE'",
                    Integer.class, orcamentoId)).isEqualTo(csrfPendingItemsBefore);
            assertThat(jdbc.queryForObject("select email_normalizado from contas_portal where email_normalizado=?",
                    String.class, oficina.email())).isEqualTo(csrfOfficeEmailBefore);
            assertThat(jdbc.queryForObject("select email_normalizado from contas_portal where id=?",
                    String.class, contaConfirmacaoEmailId)).isEqualTo(csrfConfirmationEmailBefore);
            assertThat(jdbc.queryForObject("select estado from vinculos_portal where id=?",
                    String.class, Long.parseLong(vinculoConvite))).isEqualTo(csrfInviteStateBefore);
            assertThat(jdbc.queryForObject("select estado from vinculos_portal where id=?",
                    String.class, Long.parseLong(vinculoAtivacaoA))).isEqualTo(csrfActivationStateBefore);
            assertThat(jdbc.queryForObject("""
                    select count(*) from tokens_conta_portal
                    where token_digest=? and consumido_em is null and revogado_em is null
                    """, Integer.class, portalTokens.digest(tokenRecuperacaoValido))).isEqualTo(csrfRecoveryTokenActiveBefore);
            assertThat(jdbc.queryForObject("""
                    select count(*) from tokens_conta_portal
                    where token_digest=? and consumido_em is null and revogado_em is null
                    """, Integer.class, portalTokens.digest(tokenConfirmacaoEmail))).isEqualTo(csrfEmailTokenActiveBefore);
            String patioPrivateMediaName = "CTPAT22_INTERNO_" + oficina.empresaId() + ".png";
            byte[] patioPngSignature = new byte[] {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10};
            var patioMediaUpload = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                            .multipart("/v1/patio/atividades/{id}/midias", atividadePatioId)
                            .file(new MockMultipartFile("arquivo", patioPrivateMediaName, "image/png", patioPngSignature))
                            .param("visibilidade", "INTERNO")
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                    .andExpect(status().isOk()).andReturn();
            patioPrivateMediaId = json.readTree(patioMediaUpload.getResponse().getContentAsString())
                    .path("data").path("id").asLong();
            assertThat(jdbc.queryForObject("select visibilidade from public.patio_atividade_midias where id=? and empresa_id=?",
                    String.class, patioPrivateMediaId, oficina.empresaId())).isEqualTo("INTERNO");
            String patioPublishedMediaName = "CTPAT23_PUBLICADA_" + oficina.empresaId() + ".png";
            patioPublishedMediaId = enviarMidiaPatio(oficina, atividadePatioId, patioPublishedMediaName,
                    pngSinteticoValido(), "TODOS");
            assertThat(jdbc.queryForObject("select visibilidade from public.patio_atividade_midias where id=? and empresa_id=?",
                    String.class, patioPublishedMediaId, oficina.empresaId())).isEqualTo("TODOS");
            ProcessBuilder playwrightBuilder = new ProcessBuilder("node", executor.toString())
                    .directory(frontend.toFile())
                    .redirectErrorStream(true);
            playwrightBuilder.environment().put("PORTAL_E2E_BASE_URL", "http://127.0.0.1:" + frontendPort);
            playwrightBuilder.environment().put("PORTAL_E2E_EMAIL", oficina.email());
            playwrightBuilder.environment().put("PORTAL_E2E_PASSWORD", oficina.senha());
            playwrightBuilder.environment().put("PORTAL_E2E_SCREENSHOT", screenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_MOBILE_SCREENSHOT", mobileScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_ZOOM_SCREENSHOT", zoomScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_ORCAMENTO_ID", Long.toString(orcamentoId));
            playwrightBuilder.environment().put("PORTAL_E2E_ORCAMENTO_NUMERO",
                    jdbc.queryForObject("select numero_proposta from public.propostas_orcamento where id=?", String.class, orcamentoId));
            playwrightBuilder.environment().put("PORTAL_E2E_PARTIAL_ORCAMENTO_ID", Long.toString(orcamentoParcialPortalId));
            playwrightBuilder.environment().put("PORTAL_E2E_PARTIAL_QUOTE_ITEM_IDS",
                    String.join(",", itensOrcamentoParcialPortal.stream().map(String::valueOf).toList()));
            playwrightBuilder.environment().put("PORTAL_E2E_PARTIAL_QUOTE_SCREENSHOT",
                    repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-ui-004-aprovacao-parcial.png").toString());
            playwrightBuilder.environment().put("PORTAL_E2E_CONFLICT_QUOTE_SCREENSHOT",
                    repositorio.resolve("qa/homologacao/14-portal-cliente/evidencias/ui/portal-ct-ui-004-conflito-409.png").toString());
            playwrightBuilder.environment().put("PORTAL_E2E_QUOTE_ITEM_IDS",
                    String.join(",", itensOrcamentoPortal.stream().map(String::valueOf).toList()));
            playwrightBuilder.environment().put("PORTAL_E2E_QUOTE_SCREENSHOT", quoteScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PRIVATE_FIELDS_SCREENSHOT", privateQuoteFieldsScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PRIVATE_OBSERVATION", observacaoInternaCatalogo);
            playwrightBuilder.environment().put("PORTAL_E2E_PRIVATE_COST", "37,41");
            playwrightBuilder.environment().put("PORTAL_E2E_REVIEW_ORCAMENTO_ID", Long.toString(orcamentoEmRevisaoId));
            playwrightBuilder.environment().put("PORTAL_E2E_REVIEW_QUOTE_SCREENSHOT", reviewQuoteScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_RECEIPT_SCREENSHOT", receiptScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_RECEIPT_PDF", receiptPdf.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_DOCS_SCREENSHOT", documentsScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_DOCS_PDF", documentsPdf.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_DOCS_VERSION_PDF", documentsVersionPdf.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_LEGACY_VERSION_ID", Long.toString(revisaoLegadaSemPdfId));
            playwrightBuilder.environment().put("PORTAL_E2E_THIRD_PARTY_VERSION_ID", Long.toString(revisaoTerceiroMesmoTenantId));
            playwrightBuilder.environment().put("PORTAL_E2E_INVITE_TOKEN", tokenConvite);
            playwrightBuilder.environment().put("PORTAL_E2E_INVITE_EMAIL", oficina.email());
            playwrightBuilder.environment().put("PORTAL_E2E_INVITE_SCREENSHOT", inviteScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_WRONG_EMAIL", emailIdentidadeDiferente);
            playwrightBuilder.environment().put("PORTAL_E2E_WRONG_PASSWORD", senhaIdentidadeDiferente);
            playwrightBuilder.environment().put("PORTAL_E2E_BACKEND_URL", "http://127.0.0.1:" + serverPort);
            playwrightBuilder.environment().put("PORTAL_E2E_PORTAL_CREDENTIAL", oficina.credencial());
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_CREDENTIAL", credencialInternaMesmoEmail);
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_TENANT_ID", Long.toString(empresaInternaCompartilhada));
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_CLIENT_ID", Long.toString(clienteInternoCompartilhado));
            playwrightBuilder.environment().put("PORTAL_E2E_NO_INVITE_EMAIL", emailSemConvite);
            playwrightBuilder.environment().put("PORTAL_E2E_NO_INVITE_PASSWORD", senhaSemConvite);
            playwrightBuilder.environment().put("PORTAL_E2E_NO_INVITE_SCREENSHOT", noInviteScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_CONCURRENT_INVITE_TOKEN_A", tokenAtivacaoA);
            playwrightBuilder.environment().put("PORTAL_E2E_CONCURRENT_INVITE_TOKEN_B", tokenAtivacaoB);
            playwrightBuilder.environment().put("PORTAL_E2E_CONCURRENT_INVITE_EMAIL", emailAtivacaoConcorrente);
            playwrightBuilder.environment().put("PORTAL_E2E_CONCURRENT_INVITE_SCREENSHOT_A", concurrentActivationScreenshotA.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_CONCURRENT_INVITE_SCREENSHOT_B", concurrentActivationScreenshotB.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_RECOVERY_EMAIL", emailRecuperacao);
            playwrightBuilder.environment().put("PORTAL_E2E_RECOVERY_UNKNOWN_EMAIL", emailRecuperacaoInexistente);
            playwrightBuilder.environment().put("PORTAL_E2E_RECOVERY_OLD_CREDENTIAL", sessaoAnteriorRecuperacao);
            playwrightBuilder.environment().put("PORTAL_E2E_RESET_VALID_TOKEN", tokenRecuperacaoValido);
            playwrightBuilder.environment().put("PORTAL_E2E_RESET_EXPIRED_TOKEN", tokenRecuperacaoExpirado);
            playwrightBuilder.environment().put("PORTAL_E2E_RESET_PASSWORD", senhaRecuperada);
            playwrightBuilder.environment().put("PORTAL_E2E_RESET_EXPIRED_SCREENSHOT", recoveryExpiredScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_RESET_SUCCESS_SCREENSHOT", recoverySuccessScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_RESET_REPLAY_SCREENSHOT", recoveryReplayScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_RECOVERY_SCREENSHOT", recoveryScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_CHANGE_EMAIL", contaAlteracaoEmail.email());
            playwrightBuilder.environment().put("PORTAL_E2E_CHANGE_PASSWORD", contaAlteracaoEmail.senha());
            playwrightBuilder.environment().put("PORTAL_E2E_CHANGE_EMAIL_TARGET", emailDestinoSolicitado);
            playwrightBuilder.environment().put("PORTAL_E2E_CHANGE_EMAIL_SCREENSHOT", emailChangeScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_CONFIRM_EMAIL_TOKEN", tokenConfirmacaoEmail);
            playwrightBuilder.environment().put("PORTAL_E2E_CONFIRM_EMAIL_OLD_CREDENTIAL", sessaoAnteriorEmailConfirmacao);
            playwrightBuilder.environment().put("PORTAL_E2E_CONFIRM_EMAIL_SCREENSHOT", emailConfirmedScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_VINCULO_A", oficina.vinculoId());
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_VINCULO_B", vinculoConvite);
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_VEHICLE_B_ID", Long.toString(veiculoOficinaBId));
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_SERVICE_B", diagnosticoPublicadoB);
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_SERVICE_ORDER_B", numeroOrdemServicoB);
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_QUOTE_B_ID", Long.toString(orcamentoOficinaBId));
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_QUOTE_B_NUMBER", numeroOrcamentoOficinaB);
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_PLATE_A", placaOficinaA);
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_PLATE_B", placaOficinaB);
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_PLATE_B2", placaOficinaB2);
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_CLEARED_SCREENSHOT", officeSwitchClearedScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_SWITCH_RESULT_SCREENSHOT", officeSwitchResultScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_TABS_SCREENSHOT_A", officeTabsScreenshotA.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_TABS_SCREENSHOT_B", officeTabsScreenshotB.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_OFFICE_AB_EVIDENCE_DIR", officeAbEvidenceDirectory.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_KM_UNMEASURED_PLATE", placaKmSemMedicao);
            playwrightBuilder.environment().put("PORTAL_E2E_KM_MEASURED_ZERO_PLATE", placaKmZeroMedida);
            playwrightBuilder.environment().put("PORTAL_E2E_KM_SCREENSHOT", mileageScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_PRIVACY_CPF", cpfInternoPortal);
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_PRIVACY_CLIENT_OBSERVATION", observacaoClienteInternaPortal);
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_PRIVACY_VEHICLE_OBSERVATION", observacaoVeiculoInternaPortal);
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_PRIVACY_COMMISSIONED_NAME", nomeComissionadoInternoPortal);
            playwrightBuilder.environment().put("PORTAL_E2E_INTERNAL_PRIVACY_SCREENSHOT", internalPrivacyScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PREVIOUS_OWNER_NAME", nomeProprietarioAnterior);
            playwrightBuilder.environment().put("PORTAL_E2E_PREVIOUS_OWNER_EMAIL", emailProprietarioAnterior);
            playwrightBuilder.environment().put("PORTAL_E2E_PREVIOUS_OWNER_SCREENSHOT", previousOwnerScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_VEICULO_ID", Long.toString(veiculoId));
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_VEICULO_ID", Long.toString(veiculoId));
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_DATA_PREFERIDA", dataPreferidaAgendamentoPortal.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_SERVICO", servicoAgendamentoPortal);
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_SCREENSHOT", appointmentRequestScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_CONTRAPROPOSTA_ID", Long.toString(pedidoContrapropostaPortal));
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_CONTRAPROPOSTA_DATA", dataContrapropostaPortal.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_CONTRAPROPOSTA_INICIO", "14:00:00");
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_CONTRAPROPOSTA_FIM", "15:00:00");
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_CONTRAPROPOSTA_EXPIRA_EM", expiraEmContrapropostaPortal.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_CONTRAPROPOSTA_SCREENSHOT", appointmentCounterproposalPendingScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_AGD_CONTRAPROPOSTA_ACEITA_SCREENSHOT", appointmentCounterproposalScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_RECEPCAO_SCREENSHOT", patioReceptionScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_ENTREGA_SCREENSHOT", patioDeliveryScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_MOBILE_ENTREGA_SCREENSHOT", patioMobileDeliveryScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_PRIVATE_OBSERVATION", observacaoPatioInterna);
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_PRIVATE_MEDIA_ID", Long.toString(patioPrivateMediaId));
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_PRIVATE_MEDIA_NAME", patioPrivateMediaName);
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_PRIVATE_MEDIA_SCREENSHOT", patioPrivateMediaScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_PUBLISHED_MEDIA_ID", Long.toString(patioPublishedMediaId));
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_PUBLISHED_MEDIA_NAME", patioPublishedMediaName);
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_PUBLISHED_MEDIA_SCREENSHOT", patioPublishedMediaScreenshot.toString());
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_ADMIN_CREDENTIAL", oficina.adminInterno());
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_TENANT_ID", Long.toString(oficina.empresaId()));
            playwrightBuilder.environment().put("PORTAL_E2E_PATIO_CLIENT_ID", Long.toString(oficina.clienteId()));
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_DIAGNOSIS", "Diagnóstico compartilhado pela oficina via Playwright");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_PRIVATE", "SEGREDO INTERNO PLAYWRIGHT");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_APPROVAL_STATUS", "Aguardando aprovação");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_PARTS_STATUS", "Aguardando peças");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_EXECUTION_STATUS", "Em execução");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_EXECUTION_STARTED", "Execução iniciada em");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_READY_STATUS", "Pronto para retirada");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_READY_AT", "Liberado para retirada em");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_FORECAST",
                    "Previsão informada pela oficina: " + previsaoPortalAtrasada.format(DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm")));
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_FORECAST_MISSING",
                    "A oficina ainda não informou uma previsão de entrega.");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_UNMAPPED_ORDER", ordemStatusCustomPortal);
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_UNMAPPED_STATUS", "Etapa personalizada sem mapeamento");
            playwrightBuilder.environment().put("PORTAL_E2E_SERVICE_STATUS_SCREENSHOT", serviceStatusScreenshot.toString());
            var respostaVeiculosPortal = mvc.perform(get("/v1/portal/veiculos")
                            .header("Authorization", "Bearer " + oficina.credencial())
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isOk()).andReturn();
            String jsonVeiculosPortal = respostaVeiculosPortal.getResponse().getContentAsString(StandardCharsets.UTF_8);
            assertThat(jsonVeiculosPortal).doesNotContain(cpfInternoPortal, observacaoClienteInternaPortal,
                    observacaoVeiculoInternaPortal, nomeComissionadoInternoPortal,
                    "\"cpf\"", "\"observacoes\"", "\"observacoesGerais\"", "\"comissionado\"",
                    "\"comissionadoId\"", "\"comissionado_id\"");
            Process playwright = playwrightBuilder.start();
            boolean terminou = playwright.waitFor(120, TimeUnit.SECONDS);
            if (!terminou) {
                playwright.destroyForcibly();
                throw new AssertionError("Playwright não terminou dentro de 120 segundos.");
            }
            String saida = new String(playwright.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            assertThat(playwright.exitValue()).as("saída Playwright: " + saida).isZero();
            assertThat(Files.exists(screenshot)).isTrue();
            assertThat(Files.exists(appointmentRequestScreenshot)).isTrue();
            assertThat(Files.exists(appointmentCounterproposalScreenshot)).isTrue();
            assertThat(Files.exists(appointmentCounterproposalPendingScreenshot)).isTrue();
            assertThat(Files.exists(mobileScreenshot)).isTrue();
            assertThat(Files.exists(zoomScreenshot)).isTrue();
            assertThat(Files.exists(reviewQuoteScreenshot)).isTrue();
            assertThat(Files.exists(inviteScreenshot)).isTrue();
            assertThat(Files.exists(noInviteScreenshot)).isTrue();
            assertThat(Files.exists(concurrentActivationScreenshotA)).isTrue();
            assertThat(Files.exists(concurrentActivationScreenshotB)).isTrue();
            assertThat(Files.exists(recoveryExpiredScreenshot)).isTrue();
            assertThat(Files.exists(recoverySuccessScreenshot)).isTrue();
            assertThat(Files.exists(recoveryReplayScreenshot)).isTrue();
            assertThat(Files.exists(recoveryScreenshot)).isTrue();
            assertThat(Files.exists(emailChangeScreenshot)).isTrue();
            assertThat(Files.exists(emailConfirmedScreenshot)).isTrue();
            assertThat(Files.exists(officeSwitchClearedScreenshot)).isTrue();
            assertThat(Files.exists(officeSwitchResultScreenshot)).isTrue();
            assertThat(Files.exists(officeTabsScreenshotA)).isTrue();
            assertThat(Files.exists(officeTabsScreenshotB)).isTrue();
            for (String screen : List.of("inicio", "agendamentos", "veiculos", "servicos", "orcamentos", "documentos", "conta")) {
                for (String context : List.of("A", "B")) {
                    Path evidence = officeAbEvidenceDirectory.resolve("portal-ct-ops-003-" + screen + "-" + context + ".png");
                    assertThat(Files.exists(evidence)).as("captura CT-OPS-003 " + screen + " oficina " + context).isTrue();
                }
            }
            assertThat(Files.exists(mileageScreenshot)).isTrue();
            assertThat(Files.exists(internalPrivacyScreenshot)).isTrue();
            assertThat(Files.exists(previousOwnerScreenshot)).isTrue();
            assertThat(Files.exists(patioPrivateMediaScreenshot)).isTrue();
            assertThat(Files.exists(patioPublishedMediaScreenshot)).isTrue();
            assertThat(Files.exists(privateQuoteFieldsScreenshot)).isTrue();
            assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento_decisoes_portal where proposta_id=?",
                    Integer.class, orcamentoId)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from itens_proposta_orcamento where proposta_id=? and resposta_cliente='APROVADO'",
                    Integer.class, orcamentoId)).isEqualTo(itensOrcamentoPortal.size());
            assertThat(jdbc.queryForObject("""
                    select count(*) from historico_proprietarios_veiculos
                    where empresa_id=? and veiculo_id=? and cliente_anterior_id=? and cliente_novo_id=?
                    """, Integer.class, oficina.empresaId(), veiculoId, clienteAnteriorId, oficina.clienteId())).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from veiculos where empresa_id=? and cliente_id=? and placa=?",
                    Integer.class, empresaConvite, clienteConvite, placaOficinaB)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from veiculos where empresa_id=? and cliente_id=? and placa=?",
                    Integer.class, empresaConvite, clienteConvite, placaOficinaB2)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id=? and id=? and numero_os=?",
                    Integer.class, empresaConvite, ordemServicoBId, numeroOrdemServicoB)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from diagnosticos where empresa_id=? and ordem_servico_id=? and problema_identificado=?",
                    Integer.class, empresaConvite, ordemServicoBId, diagnosticoPublicadoB)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from propostas_orcamento where empresa_id=? and id=? and numero_proposta=? and status='APROVADO'",
                    Integer.class, empresaConvite, orcamentoOficinaBId, numeroOrcamentoOficinaB)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from veiculos where empresa_id=? and cliente_id=? and placa=?",
                    Integer.class, oficina.empresaId(), oficina.clienteId(), placaOficinaA)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select proxima_revisao_km from veiculos where id=?",
                    Integer.class, veiculoId)).isEqualTo(20000);
            assertThat(jdbc.queryForObject("select proxima_revisao_data from veiculos where id=?",
                    java.sql.Date.class, veiculoId).toLocalDate()).isEqualTo(java.time.LocalDate.of(2027, 5, 1));
            assertThat(jdbc.queryForObject("select cpf from public.cliente where empresa_id=? and id=?",
                    String.class, oficina.empresaId(), oficina.clienteId())).isEqualTo(cpfInternoPortal);
            assertThat(jdbc.queryForObject("select observacoes_gerais from public.cliente where empresa_id=? and id=?",
                    String.class, oficina.empresaId(), oficina.clienteId())).isEqualTo(observacaoClienteInternaPortal);
            assertThat(jdbc.queryForObject("select observacoes from public.veiculos where empresa_id=? and id=?",
                    String.class, oficina.empresaId(), veiculoId)).isEqualTo(observacaoVeiculoInternaPortal);
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.itens_os_servicos s
                    join public.funcionarios f on f.id=s.mecanico_executor_id and f.empresa_id=s.empresa_id
                    join public.ordens_servico os on os.id=s.ordem_servico_id and os.empresa_id=s.empresa_id
                    where os.empresa_id=? and os.veiculo_id=? and f.nome_completo=? and s.comissao_valor=15
                    """, Integer.class, oficina.empresaId(), veiculoId, nomeComissionadoInternoPortal)).isEqualTo(1);
            assertThat(jdbc.queryForObject("""
                    select coalesce(quilometragem_atual, 0) from veiculos
                    where empresa_id=? and cliente_id=? and placa=?
                    """, Integer.class, oficina.empresaId(), oficina.clienteId(), placaKmSemMedicao)).isZero();
            assertThat(jdbc.queryForObject("""
                    select count(*) from historico_quilometragem_veiculos h
                    join veiculos v on v.id=h.veiculo_id and v.empresa_id=h.empresa_id
                    where v.empresa_id=? and v.cliente_id=? and v.placa=?
                    """, Integer.class, oficina.empresaId(), oficina.clienteId(), placaKmSemMedicao)).isZero();
            assertThat(jdbc.queryForObject("""
                    select count(*) from historico_quilometragem_veiculos h
                    join veiculos v on v.id=h.veiculo_id and v.empresa_id=h.empresa_id
                    where v.empresa_id=? and v.cliente_id=? and v.placa=?
                      and h.quilometragem=0 and h.origem='CADASTRO'
                    """, Integer.class, oficina.empresaId(), oficina.clienteId(), placaKmZeroMedida)).isEqualTo(1);
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.agd_lista_espera
                    where empresa_id=? and cliente_id=? and veiculo_id=? and data_preferida=?
                      and periodo_preferido='MANHA' and servicos_desejados=? and status='AGUARDANDO'
                    """, Integer.class, oficina.empresaId(), oficina.clienteId(), veiculoId,
                    java.sql.Date.valueOf(dataPreferidaAgendamentoPortal), servicoAgendamentoPortal)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from public.agd_agendamentos where empresa_id=?",
                    Integer.class, oficina.empresaId())).isEqualTo(agendamentosPortalAntes + 1);
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.agd_lista_espera w
                    join public.agd_agendamentos a on a.id=w.agendamento_gerado_id and a.empresa_id=w.empresa_id
                    where w.id=? and w.empresa_id=? and w.cliente_id=? and w.status='AGENDADO'
                      and a.data_agendamento=? and a.hora_inicio='14:00' and a.hora_fim='15:00'
                      and a.confirmado_cliente=true and a.canal_agendamento='APP'
                    """, Integer.class, pedidoContrapropostaPortal, oficina.empresaId(), oficina.clienteId(),
                    java.sql.Date.valueOf(dataContrapropostaPortal))).isEqualTo(1);
            assertThat(jdbc.queryForObject("""
                    select count(*) from public.agd_solicitacoes_portal_idempotencia
                    where empresa_id=? and cliente_id=? and lista_espera_id in (
                        select id from public.agd_lista_espera
                        where servicos_desejados=? and periodo_preferido='MANHA'
                    )
                    """, Integer.class, oficina.empresaId(), oficina.clienteId(), servicoAgendamentoPortal)).isEqualTo(1);
            assertThat(Files.exists(receiptScreenshot)).isTrue();
            assertThat(Files.size(receiptPdf)).isGreaterThan(1000);
            assertThat(Files.exists(documentsScreenshot)).isTrue();
            assertThat(Files.size(documentsPdf)).isGreaterThan(1000);
            assertThat(Files.size(documentsVersionPdf)).isGreaterThan(1000);
            byte[] pdfPersistido = jdbc.queryForObject("""
                    SELECT d.conteudo
                    FROM public.propostas_orcamento_documentos d
                    JOIN public.propostas_orcamento_revisoes r
                      ON r.id=d.revisao_id AND r.proposta_id=d.proposta_id AND r.empresa_id=d.empresa_id
                    WHERE d.proposta_id=? AND d.tipo='ORCAMENTO_PUBLICADO' AND r.numero_revisao=1
                    """, byte[].class, orcamentoId);
            byte[] pdfBaixado = Files.readAllBytes(documentsVersionPdf);
            assertThat(pdfBaixado).containsExactly(pdfPersistido);
            Map<String, Object> metadadosPdf = jdbc.queryForMap("""
                    SELECT d.nome_arquivo, d.mime_type, d.tamanho_bytes, d.sha256
                    FROM public.propostas_orcamento_documentos d
                    JOIN public.propostas_orcamento_revisoes r ON r.id=d.revisao_id
                    WHERE d.proposta_id=? AND d.tipo='ORCAMENTO_PUBLICADO' AND r.numero_revisao=1
                    """, orcamentoId);
            assertThat(metadadosPdf.get("mime_type")).isEqualTo("application/pdf");
            assertThat(metadadosPdf.get("nome_arquivo").toString())
                    .matches("orcamento-[A-Za-z0-9._-]+-revisao-1\\.pdf");
            assertThat(((Number) metadadosPdf.get("tamanho_bytes")).longValue()).isEqualTo(pdfPersistido.length);
            String hashPersistido = metadadosPdf.get("sha256").toString();
            String hashCalculado = java.util.HexFormat.of().formatHex(
                    java.security.MessageDigest.getInstance("SHA-256").digest(pdfPersistido));
            assertThat(hashPersistido.trim()).isEqualTo(hashCalculado);
            assertThatThrownBy(() -> jdbc.update("""
                    UPDATE public.propostas_orcamento_documentos
                    SET conteudo=decode('00','hex') WHERE proposta_id=? AND tipo='ORCAMENTO_PUBLICADO'
                    """, orcamentoId)).hasRootCauseMessage("ERROR: Documentos de revisão publicada são imutáveis");
            assertThat(jdbc.queryForObject("select estado from convites_portal where token_digest=?", String.class,
                    tokensDigest(tokenConvite))).isEqualTo("CONSUMIDO");
            assertThat(jdbc.queryForObject("select count(*) from vinculos_portal where empresa_id=? and cliente_id=? and email_destino_normalizado=?",
                    Integer.class, empresaSemConvite, clienteSemConvite, emailSemConvite)).isZero();
            long contaAtivada = jdbc.queryForObject("select id from contas_portal where email_normalizado=?",
                    Long.class, emailAtivacaoConcorrente);
            assertThat(jdbc.queryForObject("select count(*) from contas_portal where email_normalizado=?",
                    Integer.class, emailAtivacaoConcorrente)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from auditoria_portal where conta_id=? and acao='CONTA_ATIVADA'",
                    Integer.class, contaAtivada)).isEqualTo(1);
            assertThat(jdbc.query("select estado from convites_portal where vinculo_id in (?, ?)",
                    (rs, row) -> rs.getString("estado"), Long.parseLong(vinculoAtivacaoA), Long.parseLong(vinculoAtivacaoB)))
                    .containsExactlyInAnyOrder("CONSUMIDO", "EMITIDO");
            assertThat(jdbc.query("select estado from vinculos_portal where id in (?, ?)",
                    (rs, row) -> rs.getString("estado"), Long.parseLong(vinculoAtivacaoA), Long.parseLong(vinculoAtivacaoB)))
                    .containsExactlyInAnyOrder("ATIVO", "PENDENTE_ACEITE");

            assertThat(jdbc.queryForObject("select senha_hash from contas_portal where id=?", String.class, contaRecuperacaoId))
                    .isNotEqualTo(senhaHashOriginal);
            assertThat(senhaPortal.matches(senhaRecuperada,
                    jdbc.queryForObject("select senha_hash from contas_portal where id=?", String.class, contaRecuperacaoId))).isTrue();
            assertThat(jdbc.queryForObject("select revogada_em is not null from sessoes_portal where credencial_digest=?",
                    Boolean.class, portalTokens.digest(sessaoAnteriorRecuperacao))).isTrue();
            assertThat(jdbc.queryForObject("select consumido_em is not null from tokens_conta_portal where token_digest=?",
                    Boolean.class, portalTokens.digest(tokenRecuperacaoValido))).isTrue();
            assertThat(jdbc.queryForObject("select consumido_em is null from tokens_conta_portal where token_digest=?",
                    Boolean.class, portalTokens.digest(tokenRecuperacaoExpirado))).isTrue();
            assertThat(jdbc.queryForObject("select count(*) from auditoria_portal where conta_id=? and acao='SENHA_REDEFINIDA'",
                    Integer.class, contaRecuperacaoId)).isEqualTo(1);
            assertThat(jdbc.queryForObject("SELECT email_normalizado FROM contas_portal WHERE id=?", String.class,
                    jdbc.queryForObject("SELECT id FROM contas_portal WHERE email_normalizado=?", Long.class,
                            contaAlteracaoEmail.email()))).isEqualTo(contaAlteracaoEmail.email());
            assertThat(jdbc.queryForObject("SELECT count(*) FROM tokens_conta_portal t JOIN contas_portal c ON c.id=t.conta_id WHERE c.email_normalizado=? AND t.finalidade='ALTERACAO_EMAIL' AND t.email_destino_normalizado=? AND t.consumido_em IS NULL AND t.revogado_em IS NULL",
                    Integer.class, contaAlteracaoEmail.email(), emailDestinoSolicitado)).isEqualTo(1);
            assertThat(jdbc.queryForObject("SELECT email_normalizado FROM contas_portal WHERE id=?", String.class,
                    contaConfirmacaoEmailId)).isEqualTo(emailDestinoConfirmacao);
            assertThat(jdbc.queryForObject("SELECT email_verificado_em IS NOT NULL FROM contas_portal WHERE id=?",
                    Boolean.class, contaConfirmacaoEmailId)).isTrue();
            assertThat(jdbc.queryForObject("SELECT consumido_em IS NOT NULL FROM tokens_conta_portal WHERE token_digest=?",
                    Boolean.class, portalTokens.digest(tokenConfirmacaoEmail))).isTrue();
            assertThat(jdbc.queryForObject("SELECT revogada_em IS NOT NULL FROM sessoes_portal WHERE credencial_digest=?",
                    Boolean.class, portalTokens.digest(sessaoAnteriorEmailConfirmacao))).isTrue();
            assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_portal WHERE tipo_evento='ALERTA_EMAIL_ALTERADO_PORTAL' AND destinatario_digest=? AND estado='PENDENTE'",
                    Integer.class, portalTokens.hmac("OUTBOX_DESTINATARIO", contaConfirmacaoEmail.email()))).isEqualTo(1);
            assertThat(jdbc.queryForObject("SELECT count(*) FROM vinculos_portal WHERE conta_id=? AND estado='ATIVO'",
                    Integer.class, contaConfirmacaoEmailId)).isEqualTo(1);
            String credencialNova = loginPortal(emailDestinoConfirmacao, contaConfirmacaoEmail.senha());
            mvc.perform(get("/v1/portal/oficinas").header("Authorization", "Bearer " + credencialNova))
                    .andExpect(status().isOk()).andExpect(jsonPath("$[0].estado").value("ATIVO"));
            assertThat(jdbc.queryForObject("select count(*) from contas_portal where email_normalizado=?",
                    Integer.class, emailRecuperacaoInexistente)).isZero();
            String digestDestinatario = portalTokens.hmac("OUTBOX_DESTINATARIO", emailRecuperacao);
            assertThat(jdbc.queryForObject("select count(*) from outbox_portal where tipo_evento='RECUPERACAO_CONTA_PORTAL' and destinatario_digest=?",
                    Integer.class, digestDestinatario)).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from outbox_portal where tipo_evento='RECUPERACAO_CONTA_PORTAL' and destinatario_digest=?",
                    Integer.class, portalTokens.hmac("OUTBOX_DESTINATARIO", emailRecuperacaoInexistente))).isZero();
            String payloadRecuperacaoCifrado = jdbc.queryForObject(
                    "select payload_cifrado from outbox_portal where tipo_evento='RECUPERACAO_CONTA_PORTAL' and destinatario_digest=?",
                    String.class, digestDestinatario);
            assertThat(payloadRecuperacaoCifrado).doesNotContain(tokenRecuperacaoValido, tokenRecuperacaoExpirado);
            String payloadRecuperacao = protecao.decifrar(payloadRecuperacaoCifrado);
            String urlRecuperacao = json.readTree(payloadRecuperacao).path("url").asText();
            String tokenEnviado = urlRecuperacao.substring(urlRecuperacao.lastIndexOf("#token=") + "#token=".length());
            assertThat(tokenEnviado).hasSize(43);
            assertThat(jdbc.queryForObject("select count(*) from tokens_conta_portal where conta_id=? and finalidade='RECUPERACAO' and token_digest=?",
                    Integer.class, contaRecuperacaoId, portalTokens.digest(tokenEnviado))).isEqualTo(1);

            String hashDepoisDaRecuperacao = jdbc.queryForObject(
                    "select senha_hash from contas_portal where id=?", String.class, contaRecuperacaoId);
            mvc.perform(post("/v1/portal/auth/redefinir").contentType(MediaType.APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of("token", tokenOutraFinalidade,
                                    "novaSenha", "uma senha nova que nao sera aplicada 2026"))))
                    .andExpect(status().isGone());
            assertThat(jdbc.queryForObject("select senha_hash from contas_portal where id=?", String.class, contaRecuperacaoId))
                    .isEqualTo(hashDepoisDaRecuperacao);

            String recibo = jdbc.queryForObject(
                    "select recibo::text from propostas_orcamento_decisoes_portal where proposta_id=?",
                    String.class, orcamentoId);
            String credencialPortalVigente = loginPortal(oficina.email(), senhaRecuperada);
            mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + credencialPortalVigente))
                    .andExpect(status().isOk());
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                            "/v1/clientes/{clienteId}/acesso-portal/{vinculoId}/estado",
                            oficina.clienteId(), Long.parseLong(oficina.vinculoId()))
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of("estado", "REVOGADO", "motivo", "Fim do vínculo de teste"))))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.estado").value("REVOGADO"));
            assertThat(jdbc.queryForObject("select estado from vinculos_portal where id=?", String.class,
                    Long.parseLong(oficina.vinculoId()))).isEqualTo("REVOGADO");
            mvc.perform(get("/v1/portal/sessao").header("Authorization", "Bearer " + credencialPortalVigente))
                    .andExpect(status().isOk());
            var reciboRevogado = mvc.perform(get("/v1/portal/orcamentos/recibos/{recibo}/pdf", recibo)
                            .header("Authorization", "Bearer " + credencialPortalVigente)
                            .header("X-Portal-Vinculo", oficina.vinculoId()))
                    .andExpect(status().isForbidden()).andReturn();
            assertThat(reciboRevogado.getResponse().getContentType()).contains("application/json");
            assertThat(new String(reciboRevogado.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8))
                    .doesNotContain("%PDF-");
        } finally {
            portalServer.destroy();
            if (!portalServer.waitFor(5, TimeUnit.SECONDS)) portalServer.destroyForcibly();
            if (patioPrivateMediaId > 0) {
                mvc.perform(delete("/v1/patio/midias/{id}", patioPrivateMediaId)
                                .header("Authorization", "Bearer " + oficina.adminInterno())
                                .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                        .andExpect(status().isOk());
            }
            if (patioPublishedMediaId > 0) {
                mvc.perform(delete("/v1/patio/midias/{id}", patioPublishedMediaId)
                                .header("Authorization", "Bearer " + oficina.adminInterno())
                                .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                        .andExpect(status().isOk());
            }
            Files.deleteIfExists(log);
        }
    }

    private void aguardarPortalPronto(Process servidor, int porta, Path log) throws Exception {
        long limite = System.nanoTime() + Duration.ofSeconds(90).toNanos();
        while (System.nanoTime() < limite && servidor.isAlive()) {
            try (Socket socket = new Socket()) {
                socket.connect(new InetSocketAddress("127.0.0.1", porta), 500);
                return;
            } catch (java.io.IOException ignored) {
                // O servidor ainda está iniciando.
            }
            Thread.sleep(500);
        }
        String detalhes = Files.exists(log) ? Files.readString(log) : "sem log do Next";
        throw new AssertionError("Portal Next não ficou pronto: " + detalhes);
    }

    private PortalLinkAtivo criarVinculoAtivo(String identificador) throws Exception {
        long empresaId = empresa(identificador);
        String email = "cliente-" + identificador.toLowerCase() + "-" + empresaId + "@example.invalid";
        String senha = "frase externa segura " + identificador + " 2026";
        long clienteId = cliente(empresaId, email);
        String admin = login(empresaId, "admin-" + identificador.toLowerCase() + "-" + empresaId + "@example.invalid", "ADMIN");
        String vinculoId = emitirConvite(admin, empresaId, clienteId, email);
        String token = tokenOutbox(Long.parseLong(vinculoId));
        var ativacao = mvc.perform(post("/v1/portal/auth/ativar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", token, "nome", "Cliente " + identificador,
                                "senha", senha, "aceite", true))))
                .andExpect(status().isOk()).andReturn();
        String credencial = json.readTree(ativacao.getResponse().getContentAsString()).path("credencial").asText();
        assertThat(credencial).isNotBlank();
        return new PortalLinkAtivo(empresaId, clienteId, vinculoId, email, senha, credencial, admin);
    }

    private long criarVeiculo(PortalLinkAtivo oficina, String placa, String marca, String modelo) {
        return jdbc.queryForObject("""
                INSERT INTO public.veiculos
                    (empresa_id, cliente_id, placa, marca_informada, modelo_informado,
                     versao_informada, ano_fabricacao_informado, ano_modelo_informado,
                     quilometragem_atual, status, data_cadastro)
                VALUES (?, ?, ?, ?, ?, 'Versão sintética', 2020, 2021, 12345, 'ATIVO', CURRENT_TIMESTAMP)
                RETURNING id
                """, Long.class, oficina.empresaId(), oficina.clienteId(), placa, marca, modelo);
    }

    private long criarPagamentoPortal(long empresaId, long clienteId, long formaPagamentoId,
                                      String numero, String status, String observacao) {
        return jdbc.queryForObject("""
                insert into public.fin_pagamentos
                    (empresa_id,numero_pagamento,cliente_id,forma_pagamento_id,valor_pago,data_pagamento,
                     status,observacoes,processado_por,data_processamento)
                values (?,?,?,?,125.50,current_timestamp,?,?,1,current_timestamp)
                returning id
                """, Long.class, empresaId, numero, clienteId, formaPagamentoId, status, observacao);
    }

    private long criarAgendamentoPortal(PortalLinkAtivo oficina, long veiculoId, java.time.LocalDate data,
            java.time.LocalTime inicio, java.time.LocalTime fim, String servico) {
        String numero = "AGD-RS-" + java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        return jdbc.queryForObject("""
                insert into public.agd_agendamentos
                    (empresa_id,numero_agendamento,cliente_id,veiculo_id,data_agendamento,hora_inicio,hora_fim,
                     duracao_estimada_minutos,servicos_solicitados,problema_relatado,status,canal_agendamento,
                     confirmado_cliente,data_cadastro,versao)
                values (?,?,?,?,?,?,?,?,?,?,'AGENDADO','APP',false,current_timestamp,0)
                returning id
                """, Long.class, oficina.empresaId(), numero, oficina.clienteId(), veiculoId,
                java.sql.Date.valueOf(data), java.sql.Time.valueOf(inicio), java.sql.Time.valueOf(fim),
                Math.toIntExact(java.time.Duration.between(inicio, fim).toMinutes()), servico, servico);
    }

    private long criarStatusOs(long empresaId, String codigo) {
        return jdbc.queryForObject("""
                insert into public.status_os(empresa_id,nome,codigo,sistema,ativo,data_cadastro)
                values (?,?,?,true,true,current_timestamp) returning id
                """, Long.class, empresaId, codigo.equals("AGUARDANDO_APROVACAO") ? "Aguardando aprovação"
                : codigo.equals("AGUARDANDO_PECAS") ? "Aguardando peças" : "Etapa interna", codigo);
    }

    private Long enviarMidiaPatio(PortalLinkAtivo oficina, long atividadeId, String nome, byte[] bytes,
            String visibilidade) throws Exception {
        var resposta = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .multipart("/v1/patio/atividades/{id}/midias", atividadeId)
                        .file(new MockMultipartFile("arquivo", nome, "image/png", bytes))
                        .param("visibilidade", visibilidade)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(resposta.getResponse().getContentAsString()).path("data").path("id").asLong();
    }

    private static byte[] pngSinteticoValido() throws Exception {
        BufferedImage image = new BufferedImage(2, 2, BufferedImage.TYPE_INT_ARGB);
        image.setRGB(0, 0, 0xFF2463EB);
        image.setRGB(1, 0, 0xFF14B8A6);
        image.setRGB(0, 1, 0xFFF59E0B);
        image.setRGB(1, 1, 0xFFEF4444);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        if (!ImageIO.write(image, "png", output)) throw new IllegalStateException("PNG writer unavailable");
        return output.toByteArray();
    }

    private long criarOsComStatus(PortalLinkAtivo oficina, long veiculoId, String numero, long statusId) {
        return jdbc.queryForObject("""
                insert into public.ordens_servico
                    (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,valor_total,observacoes_internas)
                values (?,?,?,?,?,'MANUTENCAO',0,'NOTA INTERNA CT-PAT-006 NÃO EXPOR') returning id
                """, Long.class, oficina.empresaId(), numero, oficina.clienteId(), veiculoId, statusId);
    }

    private long criarItemServicoEmExecucao(long empresaId, long ordemServicoId, boolean aprovado) {
        return jdbc.queryForObject("""
                insert into public.itens_os_servicos
                    (empresa_id, ordem_servico_id, descricao, quantidade, valor_unitario, valor_total,
                     valor_final, aprovado_cliente, data_aprovacao_cliente, status_execucao, data_inicio_execucao)
                values (?, ?, 'Serviço sintético interno', 1, 120, 120, 120, ?,
                        case when ? then current_timestamp else null end, 'EM_EXECUCAO', current_timestamp)
                returning id
                """, Long.class, empresaId, ordemServicoId, aprovado, aprovado);
    }

    private void registrarAprovacaoPendente(long ordemId, String descricao, String aprovador, boolean expirada) {
        jdbc.update("""
                insert into public.aprovacoes_cliente
                    (ordem_servico_id,tipo_aprovacao,descricao,metodo_aprovacao,aprovado_por,
                     data_solicitacao,data_expiracao,status)
                values (?,'SERVICO_ADICIONAL',?,'APP',?,current_timestamp,
                        case when ? then current_timestamp - interval '1 day' else null end,'PENDENTE')
                """, ordemId, descricao, aprovador, expirada);
    }

    private long criarOrcamento(PortalLinkAtivo oficina, long veiculoId, String problema, boolean publicar) throws Exception {
        var criado = mvc.perform(post("/v1/propostas-orcamento")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficina.clienteId(),
                                "veiculoId", veiculoId, "problemaRelatado", problema))))
                .andExpect(status().isCreated()).andReturn();
        long propostaId = json.readTree(criado.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(post("/v1/propostas-orcamento/{id}/itens", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("tipoItem", "SERVICO", "descricao", "Serviço sintético do Portal",
                                "quantidade", 1, "valorUnitario", 125, "descontoPercentual", 0,
                                "descontoValor", 0, "temporario", true, "tempoPrevistoMinutos", 30))))
                .andExpect(status().isCreated());
        if (publicar) {
            mvc.perform(post("/v1/propostas-orcamento/{id}/enviar", propostaId)
                            .header("Authorization", "Bearer " + oficina.adminInterno())
                            .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                    .andExpect(status().isOk());
        }
        return propostaId;
    }

    private String publicarOrcamento(PortalLinkAtivo oficina, long propostaId) throws Exception {
        var resposta = mvc.perform(post("/v1/propostas-orcamento/{id}/enviar", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk()).andReturn();
        String token = json.readTree(resposta.getResponse().getContentAsString()).path("data").path("token").asText();
        assertThat(token).isNotBlank();
        return token;
    }

    private long criarOrcamentoComServicoEPeca(PortalLinkAtivo oficina, long veiculoId) throws Exception {
        var criado = mvc.perform(post("/v1/propostas-orcamento")
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("clienteId", oficina.clienteId(),
                                "veiculoId", veiculoId, "problemaRelatado", "Freio dianteiro"))))
                .andExpect(status().isCreated()).andReturn();
        long propostaId = json.readTree(criado.getResponse().getContentAsString()).path("data").path("id").asLong();
        var servico = mvc.perform(post("/v1/propostas-orcamento/{id}/itens", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("tipoItem", "SERVICO", "descricao", "Trocar pastilhas",
                                "quantidade", 1, "valorUnitario", 200, "descontoPercentual", 0,
                                "descontoValor", 0, "temporario", true, "tempoPrevistoMinutos", 40))))
                .andExpect(status().isCreated()).andReturn();
        long servicoId = json.readTree(servico.getResponse().getContentAsString()).path("data").path("itens").get(0).path("id").asLong();
        mvc.perform(post("/v1/propostas-orcamento/{id}/itens", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("tipoItem", "PECA", "descricao", "Pastilhas de freio",
                                "quantidade", 1, "valorUnitario", 100, "descontoPercentual", 0,
                                "descontoValor", 0, "temporario", true, "itemPaiId", servicoId))))
                .andExpect(status().isCreated());
        mvc.perform(post("/v1/propostas-orcamento/{id}/enviar", propostaId)
                        .header("Authorization", "Bearer " + oficina.adminInterno())
                        .header("X-Tenant-Id", Long.toString(oficina.empresaId())))
                .andExpect(status().isOk());
        return propostaId;
    }

    private record PortalLinkAtivo(long empresaId, long clienteId, String vinculoId, String email, String senha,
                                   String credencial, String adminInterno) {
    }

    private long empresa(String nome) {
        String cnpjSintetico = "QA" + Long.toString(System.nanoTime(), 36);
        long id = jdbc.queryForObject("""
                insert into empresa(cnpj,nome_fantasia,razao_social,ativo,data_cadastro,empresa_principal)
                values (?, ?, ?, true, now(), false) returning id
                """, Long.class, cnpjSintetico, "Oficina " + nome, "Oficina " + nome);
        int assinatura = jdbc.update("""
                insert into assinaturas_empresas(empresa_id,plano_id,data_inicio,data_fim,valor_mensal,status)
                select ?, id, current_date, current_date + 30, 0, 'ATIVO'
                from planos_assinatura where nivel=3 and ativo order by id limit 1
                """, id);
        assertThat(assinatura).isEqualTo(1);
        return id;
    }

    private long cliente(long empresa, String email) {
        return jdbc.queryForObject("""
                insert into cliente(empresa_id,tipo_cliente,nome_completo,email,status,data_cadastro,versao)
                values (?, 'PESSOA_FISICA', 'Cliente Portal QA', ?, 'ATIVO', now(), 0) returning id
                """, Long.class, empresa, email);
    }

    private String emitirConvite(String tokenInterno, long empresa, long cliente, String email) throws Exception {
        var response = mvc.perform(post("/v1/clientes/{id}/acesso-portal/convites", cliente)
                        .header("Authorization", "Bearer " + tokenInterno)
                        .header("X-Tenant-Id", Long.toString(empresa)).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "versaoCadastro", 0))))
                .andExpect(status().isAccepted()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("data").path("vinculoId").asText();
    }

    private String tokenOutbox(long vinculoId) throws Exception {
        long conviteId = jdbc.queryForObject("select id from convites_portal where vinculo_id=?", Long.class, vinculoId);
        java.util.List<String> payloads = jdbc.queryForList("select payload_cifrado from outbox_portal",
                String.class);
        String payload = payloads.stream().map(protecao::decifrar)
                .filter(value -> {
                    try { return json.readTree(value).path("conviteId").asLong() == conviteId; }
                    catch (Exception ignored) { return false; }
                }).findFirst().orElseThrow();
        return json.readTree(payload).path("url").asText().split("#token=")[1];
    }

    private String ativarVinculoPortal(String vinculoId, String nome, String senha) throws Exception {
        var ativado = mvc.perform(post("/v1/portal/auth/ativar").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("token", tokenOutbox(Long.parseLong(vinculoId)),
                                "nome", nome, "senha", senha, "aceite", true))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(ativado.getResponse().getContentAsString()).path("credencial").asText();
    }

    private String loginPortal(String email, String password) throws Exception {
        var response = mvc.perform(post("/v1/portal/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "senha", password))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("credencial").asText();
    }

    private String tokensDigest(String token) throws Exception {
        return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }

    private String login(long empresa, String email, String nomeGrupo) throws Exception {
        GrupoUsuario grupo = grupos.save(TestDataBuilder.umGrupoUsuario()
                .comEmpresaId(empresa).comNome(nomeGrupo).build());
        Usuario usuario = usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa)
                .comEmail(email).comSenha(senhaInterna.encode("senha interna segura"))
                .comGrupo(grupo).build());
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", usuario.getEmail(), "senha", "senha interna segura"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("accessToken").asText();
    }
}
