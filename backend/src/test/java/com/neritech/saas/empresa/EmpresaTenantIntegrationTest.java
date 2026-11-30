package com.neritech.saas.empresa;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;
import java.util.Locale;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
class EmpresaTenantIntegrationTest extends AbstractIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void gravaDocumentoCanonicoERejeitaDuplicidadeComCadastroLegadoFormatado() throws Exception {
        long empresaA = empresa("DOC-A");
        long empresaB = empresa("DOC-B");
        String documentoLegado = cpfDaEmpresa(empresaB);
        jdbc.update("UPDATE empresa SET cnpj=? WHERE id=?", cpfFormatado(documentoLegado), empresaB);
        String token = login(empresaA, "documento-" + empresaA + "@example.test", "ADMIN");
        int versao = jdbc.queryForObject("SELECT versao FROM empresa WHERE id=?", Integer.class, empresaA);

        var cadastro = new java.util.HashMap<>(Map.<String, Object>of("nomeFantasia", "Oficina QA",
                "razaoSocial", "Oficina QA Ltda.", "tipoEmpresa", "MECANICA", "versao", versao,
                "tipoPessoa", "PF", "cnpj", documentoLegado));
        mvc.perform(put("/v1/empresas/{id}", empresaA).header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(cadastro)))
                .andExpect(status().isConflict());

        String documentoNovo = cpfDaEmpresa(empresaA);
        cadastro.put("cnpj", cpfFormatado(documentoNovo));
        mvc.perform(put("/v1/empresas/{id}", empresaA).header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(cadastro)))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT cnpj FROM empresa WHERE id=?", String.class, empresaA))
                .isEqualTo(documentoNovo);
    }

    @Test
    void cadastroGeralReverteEmpresaEEnderecoQuandoConfiguracaoDaOficinaFalha() throws Exception {
        long empresa = empresa("AT");
        int versao = jdbc.queryForObject("SELECT versao FROM empresa WHERE id=?", Integer.class, empresa);
        String token = login(empresa, "cadastro-" + empresa + "@example.test", "ADMIN");
        String nome = "Oficina editada";
        var cadastro = Map.of("nomeFantasia", nome, "razaoSocial", "Oficina editada Ltda.",
                "tipoPessoa", "PF", "cnpj", cpfDaEmpresa(empresa), "tipoEmpresa", "MECANICA");
        var endereco = Map.of("empresaId", empresa, "cep", "60000-001", "logradouro", "Rua QA", "numero", "2",
                "bairro", "Centro", "cidade", "Fortaleza", "estado", "CE", "tipoEndereco", "MATRIZ");
        var oficina = Map.of("empresaId", empresa, "permiteAgendamentoOnline", true);

        mvc.perform(put("/v1/empresas/{id}/dados-gerais", empresa)
                .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("versao", versao, "empresa", cadastro, "endereco", Map.of("dados", endereco),
                        "oficina", Map.of("dados", oficina)))))
                .andExpect(status().is4xxClientError());

        assertThat(jdbc.queryForObject("SELECT nome_fantasia FROM empresa WHERE id=?", String.class, empresa))
                .isEqualTo("Empresa AT");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM enderecos_empresa WHERE empresa_id=?", Integer.class, empresa))
                .isZero();
    }

    @Test
    void camposObrigatoriosDeAtendimentoAfetamOsApenasDaEmpresaConfigurada() throws Exception {
        long empresaA = empresa("OS-A");
        long empresaB = empresa("OS-B");
        String tokenA = login(empresaA, "atendimento-" + empresaA + "@example.test", "ADMIN");
        String tokenB = login(empresaB, "atendimento-" + empresaB + "@example.test", "ADMIN");

        mvc.perform(put("/v1/configuracoes-complementares-empresa/ATENDIMENTO")
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("dados", Map.of(
                        "campoKmObrigatorio", true, "campoNivelTanqueObrigatorio", true)))))
                .andExpect(status().isOk());

        Map<String, Object> ordem = new java.util.HashMap<>(Map.of(
                "empresaId", empresaA, "numeroOS", "QA-ATENDIMENTO", "tipoOS", "MANUTENCAO", "valorTotal", 0));
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(ordem)))
                .andExpect(status().isUnprocessableEntity());

        ordem.put("quilometragemEntrada", 0);
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(ordem)))
                .andExpect(status().isUnprocessableEntity());

        ordem.put("nivelCombustivelEntrada", "MEIO");
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(ordem)))
                .andExpect(status().isCreated());

        ordem.put("empresaId", empresaB);
        ordem.remove("quilometragemEntrada");
        ordem.remove("nivelCombustivelEntrada");
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenB)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(ordem)))
                .andExpect(status().isCreated());
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM ordens_servico WHERE empresa_id = ? AND numero_os = 'QA-ATENDIMENTO'
                AND quilometragem_entrada = 0 AND nivel_combustivel_entrada = '1/2'
                """, Integer.class, empresaA)).isEqualTo(1);
    }

    @Test
    void empresaANaoPodeConsultarEditarExcluirNemEnviarLogoParaEmpresaB() throws Exception {
        long empresaA = empresa("A");
        long empresaB = empresa("B");
        String tokenA = login(empresaA, "a" + empresaA + "@t.co", "ADMIN");
        String tokenB = login(empresaB, "b" + empresaB + "@t.co", "ADMIN");
        String viewerA = login(empresaA, "v" + empresaA + "@t.co", "LEITOR");

        mvc.perform(get("/v1/empresas/{id}", empresaA).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());
        mvc.perform(get("/v1/empresas/{id}", empresaB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/empresas/{id}", empresaB).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk());
        mvc.perform(get("/v1/empresas/{id}", empresaA).header("Authorization", "Bearer " + viewerA))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/enderecos-empresa/empresa/{id}", empresaA)
                .header("Authorization", "Bearer " + viewerA))
                .andExpect(status().isForbidden());

        // Download da logo também exige isolamento, inclusive quando não existe arquivo.
        mvc.perform(get("/v1/empresas/{id}/logo", empresaB)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/empresas/{id}/logo", empresaA)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        mvc.perform(get("/v1/empresas").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(empresaA));
        String cnpjB = jdbc.queryForObject("select cnpj from empresa where id=?", String.class, empresaB);
        mvc.perform(get("/v1/empresas").param("cnpj", cnpjB)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        String payload = json.writeValueAsString(Map.of(
                "nomeFantasia", "ALTERACAO-CRUZADA",
                "razaoSocial", "ALTERACAO-CRUZADA",
                "cnpj", "12345678909"
        ));
        mvc.perform(put("/v1/empresas/{id}", empresaB)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/v1/empresas/{id}", empresaB)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
        mvc.perform(multipart("/v1/empresas/{id}/logo", empresaB)
                .file(new MockMultipartFile("file", "logo.png", "image/png", new byte[]{1, 2, 3}))
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/empresas/{id}", empresaA)
                .header("Authorization", "Bearer " + viewerA)
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isForbidden());

        // O cadastro de outras empresas não pode ser liberado por uma ROLE_ADMIN local.
        mvc.perform(post("/v1/empresas").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isForbidden());

        assertThat(jdbc.queryForObject("select count(*) from empresa where id=?", Integer.class, empresaB)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select nome_fantasia from empresa where id=?", String.class, empresaB)).isEqualTo("Empresa B");
        assertThat(jdbc.queryForObject("select logo_path from empresa where id=?", String.class, empresaB)).isNull();
        assertThat(jdbc.queryForObject("select count(*) from empresa where id=?", Integer.class, empresaA)).isEqualTo(1);
    }

    @Test
    void configuracoesDaEmpresaNaoVazamEntreTenants() throws Exception {
        long empresaA = empresa("A");
        long empresaB = empresa("B");
        String tokenA = login(empresaA, "a" + empresaA + "@t.co", "ADMIN");

        for (String base : new String[] {
                "/v1/enderecos-empresa", "/v1/configuracoes-empresa",
                "/v1/configuracoes-fiscais", "/v1/configuracoes-oficina"
        }) {
            mvc.perform(get(base + "/empresa/{id}", empresaB)
                    .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isForbidden());
            mvc.perform(get(base).header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.totalElements").value(0));
        }

        mvc.perform(get("/v1/movimentacoes-estoque/empresa/{id}", empresaB)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
    }

    @Test
    void contatosDaEmpresaSaoPersistidosEIsoladosPorTenant() throws Exception {
        long empresaA = empresa("A");
        long empresaB = empresa("B");
        String tokenA = login(empresaA, "contatos" + empresaA + "@t.co", "ADMIN");
        int versao = jdbc.queryForObject("select versao from empresa where id=?", Integer.class, empresaA);
        String atualizacao = json.writeValueAsString(Map.of(
                "nomeFantasia", "Empresa A",
                "razaoSocial", "Empresa A Ltda",
                "tipoPessoa", "PF", "cnpj", cpfDaEmpresa(empresaA),
                "tipoEmpresa", "MECANICA",
                "versao", versao,
                "contatos", java.util.List.of(
                        Map.of("tipoContato", "EMAIL", "contato", "contato" + empresaA + "@t.co"),
                        Map.of("tipoContato", "TELEFONE", "contato", "(11) 99999-9999"))));

        mvc.perform(put("/v1/empresas/{id}", empresaA)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(atualizacao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.contatos.length()").value(2))
                .andExpect(jsonPath("$.data.contatos[0].tipoContato").value("EMAIL"));

        assertThat(jdbc.queryForObject("select count(*) from contatos_empresa where empresa_id=?", Integer.class, empresaA))
                .isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from contatos_empresa where empresa_id=?", Integer.class, empresaB))
                .isZero();
        assertThat(jdbc.queryForObject("select contato from contatos_empresa where empresa_id=? and tipo_contato='TELEFONE'", String.class, empresaA))
                .isEqualTo("11999999999");
        mvc.perform(get("/v1/empresas/{id}", empresaB)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
    }

    @Test
    void contatoInvalidoNaoApagaOsContatosPreviamentePersistidos() throws Exception {
        long empresaA = empresa("CI");
        String tokenA = login(empresaA, "contato-invalido" + empresaA + "@t.co", "ADMIN");
        int versao = jdbc.queryForObject("select versao from empresa where id=?", Integer.class, empresaA);
        String payloadInicial = json.writeValueAsString(Map.of(
                "nomeFantasia", "Oficina contato",
                "razaoSocial", "Oficina contato Ltda",
                "tipoPessoa", "PF", "cnpj", cpfDaEmpresa(empresaA),
                "tipoEmpresa", "MECANICA",
                "versao", versao,
                "contatos", java.util.List.of(Map.of("tipoContato", "EMAIL", "contato", "ok@oficina.test"))));
        mvc.perform(put("/v1/empresas/{id}", empresaA)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payloadInicial))
                .andExpect(status().isOk());

        int versaoAtual = jdbc.queryForObject("select versao from empresa where id=?", Integer.class, empresaA);
        String payloadInvalido = json.writeValueAsString(Map.of(
                "nomeFantasia", "Oficina contato",
                "razaoSocial", "Oficina contato Ltda",
                "tipoPessoa", "PF", "cnpj", cpfDaEmpresa(empresaA),
                "tipoEmpresa", "MECANICA",
                "versao", versaoAtual,
                "contatos", java.util.List.of(Map.of("tipoContato", "TELEFONE", "contato", "(00) 99999-1010"))));
        mvc.perform(put("/v1/empresas/{id}", empresaA)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payloadInvalido))
                .andExpect(status().isBadRequest());

        assertThat(jdbc.queryForObject("select contato from contatos_empresa where empresa_id=?", String.class, empresaA))
                .isEqualTo("ok@oficina.test");
    }

    @Test
    void logoInvalidaNaoEPersistidaEExclusaoFisicaDaEmpresaEProibida() throws Exception {
        long empresaA = empresa("A");
        String tokenA = login(empresaA, "a" + empresaA + "@t.co", "ADMIN");

        mvc.perform(multipart("/v1/empresas/{id}/logo", empresaA)
                .file(new MockMultipartFile("file", "logo.svg", "image/svg+xml",
                        "<svg onload='alert(1)'/>".getBytes(java.nio.charset.StandardCharsets.UTF_8)))
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(multipart("/v1/empresas/{id}/logo", empresaA)
                .file(new MockMultipartFile("file", "imagem.png", "image/png", new byte[]{1, 2, 3}))
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isUnprocessableEntity());

        // Assinatura PNG correta, mas imagem truncada: não é um arquivo decodificável.
        mvc.perform(multipart("/v1/empresas/{id}/logo", empresaA)
                .file(new MockMultipartFile("file", "falsa.png", "image/png",
                        new byte[]{(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10}))
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isUnprocessableEntity());

        mvc.perform(delete("/v1/empresas/{id}", empresaA)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("select logo_path from empresa where id=?", String.class, empresaA)).isNull();
        assertThat(jdbc.queryForObject("select count(*) from empresa where id=?", Integer.class, empresaA)).isEqualTo(1);
    }

    @Test
    void rejeitaVersaoObsoletaEIgnoraLogoPathForjado() throws Exception {
        long empresaA = empresa("A");
        String tokenA = login(empresaA, "a" + empresaA + "@t.co", "ADMIN");
        int versao = jdbc.queryForObject("select versao from empresa where id=?", Integer.class, empresaA);
        String atualizacao = json.writeValueAsString(Map.of(
                "nomeFantasia", "Oficina segura", "razaoSocial", "Empresa segura",
                "tipoPessoa", "PF", "cnpj", cpfDaEmpresa(empresaA), "versao", versao,
                "tipoEmpresa", "MECANICA", "logoPath", "/etc/passwd"));
        mvc.perform(put("/v1/empresas/{id}", empresaA)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(atualizacao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.logoPath").doesNotExist());
        assertThat(jdbc.queryForObject("select logo_path from empresa where id=?", String.class, empresaA)).isNull();

        mvc.perform(put("/v1/empresas/{id}", empresaA)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(atualizacao))
                .andExpect(status().isConflict());
    }

    @Test
    void mudancaFiscalGravaHistoricoVersionadoComAutorRealESemSegredos() throws Exception {
        long empresaA = empresa("A");
        long empresaB = empresa("B");
        String emailA = "audit" + empresaA + "@t.co";
        String tokenA = login(empresaA, emailA, "ADMIN");
        String tokenB = login(empresaB, "audit" + empresaB + "@t.co", "ADMIN");

        String criar = json.writeValueAsString(Map.of(
                "empresaId", empresaA, "regimeTributario", "SIMPLES_NACIONAL",
                "ambienteNfe", "HOMOLOGACAO"));
        mvc.perform(post("/v1/configuracoes-fiscais")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(criar))
                .andExpect(status().isCreated());
        long configId = jdbc.queryForObject(
                "select id from configuracoes_fiscais where empresa_id=?", Long.class, empresaA);
        int versaoFiscal = jdbc.queryForObject(
                "select versao from configuracoes_fiscais where id=?", Integer.class, configId);

        String alterar = json.writeValueAsString(Map.of(
                "empresaId", empresaA, "regimeTributario", "LUCRO_PRESUMIDO",
                "ambienteNfe", "PRODUCAO", "versao", versaoFiscal));
        mvc.perform(put("/v1/configuracoes-fiscais/{id}", configId)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(alterar))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.versao").value(versaoFiscal + 1));

        long autor = usuarios.findByEmailIgnoreCaseAndEmpresaId(emailA, empresaA).orElseThrow().getId();
        assertThat(jdbc.queryForObject("""
                select count(*) from logs_alteracoes where empresa_id = ?
                and tabela_afetada = 'configuracoes_fiscais' and contexto_operacao = 'ADM-001'
                and usuario_responsavel = ? and campos_alterados like '%regimeTributario%'
                """, Long.class, empresaA, autor)).isEqualTo(2L);
        String auditPayload = jdbc.queryForObject("""
                select string_agg(coalesce(valores_novos, ''), ' ')
                from logs_alteracoes where empresa_id = ? and contexto_operacao = 'ADM-001'
                """, String.class, empresaA);
        assertThat(auditPayload).doesNotContain("senhaCertificado", "tokenAcessoProvedor", "certificadoDigitalA1");

        mvc.perform(get("/v1/empresas/{id}/historico", empresaA)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").isNumber())
                .andExpect(jsonPath("$.data.content[0].autor").value(autor));
        mvc.perform(get("/v1/empresas/{id}/historico", empresaA)
                .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/empresas/{id}/historico", empresaA)
                .header("Authorization", "Bearer " + tokenA).param("size", "1000"))
                .andExpect(status().isUnprocessableEntity());

        mvc.perform(put("/v1/configuracoes-fiscais/{id}", configId)
                .header("Authorization", "Bearer " + tokenB)
                .contentType(MediaType.APPLICATION_JSON).content(alterar))
                .andExpect(status().isForbidden());

        mvc.perform(put("/v1/configuracoes-fiscais/{id}", configId)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(alterar))
                .andExpect(status().isConflict());
    }

    @Test
    void validaCFOPAliquotasECamposDesconhecidosNoContratoFiscal() throws Exception {
        long empresaA = empresa("VF");
        String tokenA = login(empresaA, "validacao-fiscal" + empresaA + "@t.co", "ADMIN");
        String cfopInvalido = json.writeValueAsString(Map.of(
                "empresaId", empresaA, "cfopVendaDentroEstado", "51A2"));
        mvc.perform(post("/v1/configuracoes-fiscais")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(cfopInvalido))
                .andExpect(status().isUnprocessableEntity());

        String aliquotaInvalida = json.writeValueAsString(Map.of(
                "empresaId", empresaA, "aliquotaIcms", new java.math.BigDecimal("100.0001")));
        mvc.perform(post("/v1/configuracoes-fiscais")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(aliquotaInvalida))
                .andExpect(status().isUnprocessableEntity());

        String campoDesconhecido = "{\"empresaId\":" + empresaA + ",\"campoInventado\":true}";
        mvc.perform(post("/v1/configuracoes-fiscais")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(campoDesconhecido))
                .andExpect(status().isBadRequest());
    }

    @Test
    void enderecoExigeVersaoAtualParaEvitarSobrescreverEdicaoConcorrente() throws Exception {
        long empresaA = empresa("EV");
        String tokenA = login(empresaA, "endereco-versao" + empresaA + "@t.co", "ADMIN");
        String cadastro = json.writeValueAsString(Map.of(
                "empresaId", empresaA, "cep", "60000001", "logradouro", "Rua Um", "numero", "10",
                "bairro", "Centro", "cidade", "Fortaleza", "estado", "ce"));
        var criado = mvc.perform(post("/v1/enderecos-empresa")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(cadastro))
                .andExpect(status().isCreated()).andReturn();
        var resposta = json.readTree(criado.getResponse().getContentAsString()).path("data");
        long enderecoId = resposta.path("id").asLong();
        int versao = resposta.path("versao").asInt();
        var alteracao = new java.util.HashMap<String, Object>();
        alteracao.put("empresaId", empresaA);
        alteracao.put("versao", versao);
        alteracao.put("cep", "60000001");
        alteracao.put("logradouro", "Rua Dois");
        alteracao.put("numero", "11");
        alteracao.put("bairro", "Centro");
        alteracao.put("cidade", "Fortaleza");
        alteracao.put("estado", "CE");
        mvc.perform(put("/v1/enderecos-empresa/{id}", enderecoId)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(alteracao)))
                .andExpect(status().isOk());
        mvc.perform(put("/v1/enderecos-empresa/{id}", enderecoId)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(alteracao)))
                .andExpect(status().isConflict());
    }

    @Test
    void preferenciasDeTemaFusoEMoedaSaoValidadasAuditadasEIsoladas() throws Exception {
        long a = empresa("A");
        long b = empresa("B");
        String email = "tema" + a + "@t.co";
        String token = login(a, email, "ADMIN");
        String other = login(b, "tema" + b + "@t.co", "ADMIN");
        String payload = json.writeValueAsString(Map.of(
                "empresaId", a, "corTema", "dark", "timezone", "America/Recife", "moeda", "BRL"));
        mvc.perform(post("/v1/configuracoes-oficina")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.corTema").value("dark"));
        assertThat(jdbc.queryForObject(
                "select cor_tema from configuracoes_oficina where empresa_id = ?",
                String.class, a)).isEqualTo("dark");
        assertThat(jdbc.queryForObject("""
                select count(*) from logs_alteracoes
                where empresa_id = ? and contexto_operacao = 'ADM-001'
                and campos_alterados like '%corTema%'
                """, Long.class, a)).isGreaterThan(0L);
        mvc.perform(get("/v1/configuracoes-oficina/empresa/{id}", a)
                .header("Authorization", "Bearer " + other))
                .andExpect(status().isForbidden());

        for (Map<String, Object> fields : java.util.List.<Map<String, Object>>of(
                Map.of("empresaId", a, "corTema", "qualquer"),
                Map.of("empresaId", a, "moeda", "USD"),
                Map.of("empresaId", a, "timezone", "Fuso/Invalido")
        )) {
            mvc.perform(post("/v1/configuracoes-oficina")
                    .header("Authorization", "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(fields)))
                    .andExpect(status().isUnprocessableEntity());
        }
        mvc.perform(post("/v1/configuracoes-oficina")
                .header("Authorization", "Bearer " + other)
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isForbidden());
    }

    @Test
    void documentoInvalidoEPermissaoDeEdicaoSaoValidadosNoServidor() throws Exception {
        long a = empresa("A");
        String token = login(a, "cnpj" + a + "@t.co", "ADMIN");
        String viewer = login(a, "view" + a + "@t.co", "LEITOR");
        String invalido = json.writeValueAsString(Map.of(
                "nomeFantasia", "Oficina", "razaoSocial", "Oficina Fiscal",
                "cnpj", "00000000000000"));
        mvc.perform(put("/v1/empresas/{id}", a)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(invalido))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/v1/empresas/{id}", a)
                .header("Authorization", "Bearer " + viewer)
                .contentType(MediaType.APPLICATION_JSON).content(invalido))
                .andExpect(status().isForbidden());
        String endereco = json.writeValueAsString(Map.of(
                "empresaId", a, "cep", "123", "logradouro", "Rua A", "numero", "1",
                "bairro", "Centro", "cidade", "Recife", "estado", "PE"));
        mvc.perform(post("/v1/enderecos-empresa")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(endereco))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void uploadERemocaoDeLogoRegistramVersoesSemExporCaminhoPrivado() throws Exception {
        long empresaA = empresa("A");
        String tokenA = login(empresaA, "marca" + empresaA + "@t.co", "ADMIN");
        java.awt.image.BufferedImage imagem = new java.awt.image.BufferedImage(
                2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB);
        java.io.ByteArrayOutputStream buffer = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(imagem, "png", buffer);

        mvc.perform(multipart("/v1/empresas/{id}/logo", empresaA)
                .file(new MockMultipartFile("file", "marca.png", "image/png", buffer.toByteArray()))
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.logoPath").value("available"));
        String logoAnterior = jdbc.queryForObject("select logo_path from empresa where id=?", String.class, empresaA);
        assertThat(java.nio.file.Files.exists(java.nio.file.Path.of(logoAnterior))).isTrue();

        mvc.perform(multipart("/v1/empresas/{id}/logo", empresaA)
                .file(new MockMultipartFile("file", "marca-substituta.png", "image/png", buffer.toByteArray()))
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());
        String logoAtual = jdbc.queryForObject("select logo_path from empresa where id=?", String.class, empresaA);
        assertThat(logoAtual).isNotEqualTo(logoAnterior);
        assertThat(java.nio.file.Files.exists(java.nio.file.Path.of(logoAnterior))).isFalse();
        assertThat(java.nio.file.Files.exists(java.nio.file.Path.of(logoAtual))).isTrue();

        mvc.perform(get("/v1/empresas/{id}", empresaA)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.logoPath").value("available"));
        mvc.perform(get("/v1/empresas/{id}/logo", empresaA)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"));

        mvc.perform(delete("/v1/empresas/{id}/logo", empresaA)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNoContent());
        assertThat(java.nio.file.Files.exists(java.nio.file.Path.of(logoAtual))).isFalse();
        mvc.perform(get("/v1/empresas/{id}/logo", empresaA)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        Long alteracoes = jdbc.queryForObject("""
                select count(*) from logs_alteracoes where empresa_id = ?
                and contexto_operacao = 'ADM-001' and campos_alterados like '%marca%'
                """, Long.class, empresaA);
        assertThat(alteracoes).isEqualTo(3L);
        String historico = jdbc.queryForObject("""
                select string_agg(valores_novos, ' ') from logs_alteracoes
                where empresa_id = ? and contexto_operacao = 'ADM-001'
                """, String.class, empresaA);
        assertThat(historico).doesNotContain("/uploads/", "logo_");
    }

    private static String cpfDaEmpresa(long empresaId) {
        String base = String.format(Locale.ROOT, "%09d", 700_000_000L + empresaId);
        String primeiroDigito = base + digitoCpf(base);
        return primeiroDigito + digitoCpf(primeiroDigito);
    }

    private static String cpfFormatado(String cpf) {
        return cpf.replaceFirst("^(\\d{3})(\\d{3})(\\d{3})(\\d{2})$", "$1.$2.$3-$4");
    }

    private static int digitoCpf(String base) {
        int soma = 0;
        for (int i = 0; i < base.length(); i++) {
            soma += (base.charAt(i) - '0') * (base.length() + 1 - i);
        }
        int resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    }

    private long empresa(String suffix) {
        String document = suffix + "-" + Long.toString(System.nanoTime(), 36);
        return comAssinaturaAtiva(jdbc, jdbc.queryForObject(
                "insert into empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro, empresa_principal) " +
                "values (?, ?, ?, true, now(), false) returning id",
                Long.class, document, "Empresa " + suffix, "Empresa " + suffix));
    }

    private String login(long empresa, String email, String role) throws Exception {
        var funcao = funcoes.save(TestDataBuilder.umGrupoUsuario()
                .comNome(role).comEmpresaId(empresa).build());
        usuarios.save(TestDataBuilder.umUsuario()
                .comEmpresaId(empresa)
                .comEmail(email)
                .comSenha(encoder.encode("senha123"))
                 .comGrupo(funcao).build());
        var response = mvc.perform(post("/auth/login")
                .header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
