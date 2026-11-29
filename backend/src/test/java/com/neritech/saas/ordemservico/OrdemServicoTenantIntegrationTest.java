package com.neritech.saas.ordemservico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class OrdemServicoTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void consultaEIndicadoresRespeitamEmpresaFiltrosEOrdensSemStatus() throws Exception {
        long empresa = company("PQ");
        long outra = company("PX");
        long id = os(empresa, cliente(empresa), null);
        long fora = os(outra, cliente(outra), null);
        jdbc.update("update ordens_servico set numero_os='QA-CONSULTA-71', data_abertura=timestamp '2026-11-01 08:00', valor_total=12.70 where id in (?,?)", id, fora);
        String token = "Bearer " + login(empresa, "qa-consulta-os@test.invalid");
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token)
                        .param("busca", "consulta-71").param("situacao", "ABERTA")
                        .param("de", "2026-11-01").param("ate", "2026-11-01").param("sort", "cliente,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(id))
                .andExpect(jsonPath("$.data.content[0].situacao").value("ABERTA"));
        mvc.perform(get("/v1/ordens-servico/consulta/indicadores").header("Authorization", token)
                        .param("de", "2026-11-01").param("ate", "2026-11-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].quantidade").value(1))
                .andExpect(jsonPath("$.data[0].valorTotal").value(12.70));
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token)
                        .param("de", "2026-11-02").param("ate", "2026-11-01"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token).param("sort", "campoInvalido,asc"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void ordemSemItensExportaCabecalhoRealEMantemHoraAoConsultar() throws Exception {
        long empresa = company("PD");
        String token = "Bearer " + login(empresa, "qa-pdf-os@test.invalid");
        var dados = Map.of("empresaId", empresa, "numeroOS", "OS-QA-PDF-01", "tipoOS", "MANUTENCAO",
                "clienteId", cliente(empresa), "valorTotal", 0, "dataAbertura", "2026-11-09T23:45:00");
        var criada = mvc.perform(post("/v1/ordens-servico").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dados)))
                .andExpect(status().isCreated()).andReturn();
        long id = json.readTree(criada.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token)
                        .param("de", "2026-11-09").param("ate", "2026-11-09"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content[0].id").value(id))
                .andExpect(jsonPath("$.data.content[0].entrada").value("2026-11-09T23:45:00"));
        var arquivo = mvc.perform(get("/v1/relatorios/os/{id}", id).header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF)).andReturn();
        var leitor = new PdfReader(arquivo.getResponse().getContentAsByteArray());
        try {
            String pagina = new PdfTextExtractor(leitor).getTextFromPage(1);
            assertThat(pagina).contains("OS-QA-PDF-01", "QA Ordem PD", "Cliente teste");
        } finally {
            leitor.close();
        }
    }

    @Test
    void etiquetaRespeitaEmpresaVersaoEPermissao() throws Exception {
        long empresa = company("EQ");
        long outra = company("EX");
        long ordem = os(empresa, cliente(empresa), null);
        long etiqueta = etiqueta(empresa);
        long etiquetaExterna = etiqueta(outra);
        int versao = jdbc.queryForObject("select versao from ordens_servico where id=?", Integer.class, ordem);
        String token = "Bearer " + login(empresa, "qa-etiqueta-os@test.invalid");
        String semPermissao = "Bearer " + loginWithoutCapability(empresa, "qa-etiqueta-leitor@test.invalid");
        var corpo = json.writeValueAsString(Map.of("etiquetaId", etiqueta, "versao", versao));
        mvc.perform(put("/v1/ordens-servico/{id}/etiqueta", ordem).header("Authorization", semPermissao)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/ordens-servico/{id}/etiqueta", ordem).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("etiquetaId", etiquetaExterna, "versao", versao))))
                .andExpect(status().isNotFound());
        mvc.perform(put("/v1/ordens-servico/{id}/etiqueta", ordem).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isNoContent());
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token)
                        .param("etiquetaId", String.valueOf(etiqueta)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content[0].etiqueta").value("Revisar"));
        mvc.perform(put("/v1/ordens-servico/{id}/etiqueta", ordem).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isConflict());
    }

    private long etiqueta(long empresa) {
        return jdbc.queryForObject("""
                insert into etiquetas_ordem_servico (empresa_id, descricao, cor)
                values (?, 'Revisar', '#173b7e') returning id
                """, Long.class, empresa);
    }

    @Test
    void importacaoEhAtomicaERecusaNumeroRepetido() throws Exception {
        long empresa = company("IM");
        long cliente = cliente(empresa);
        String token = "Bearer " + login(empresa, "qa-importacao-os@test.invalid");
        String registro = payload(empresa, cliente, null, "IMP-001");
        mvc.perform(post("/v1/ordens-servico/importacao").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ordens\":[" + registro + "," + registro + "]}"))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id=? and numero_os='IMP-001'",
                Integer.class, empresa)).isZero();
        mvc.perform(post("/v1/ordens-servico/importacao").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ordens\":[" + registro + "]}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.ordens[0].numeroOS").value("IMP-001"));
    }

    @Test
    void autorizaRegistraMeioDataEImpedeExclusao() throws Exception {
        long empresa = company("AU");
        long id = os(empresa, cliente(empresa), null);
        int versao = jdbc.queryForObject("select versao from ordens_servico where id=?", Integer.class, id);
        String token = "Bearer " + login(empresa, "qa-autorizacao-os@test.invalid");
        mvc.perform(post("/v1/ordens-servico/{id}/autorizacao", id).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("metodo", "PRESENCIAL", "versao", versao))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.aprovadoCliente").value(true))
                .andExpect(jsonPath("$.data.dataAprovacaoCliente").isNotEmpty());
        mvc.perform(delete("/v1/ordens-servico/{id}", id).header("Authorization", token))
                .andExpect(status().isConflict());
    }

    @Test
    void itemCalculaValorNoServidorEFechamentoBloqueiaMudanca() throws Exception {
        long empresa = company("IT");
        long id = os(empresa, cliente(empresa), null);
        long statusFinal = criarStatus(empresa, "FINALIZADA", true);
        String token = "Bearer " + login(empresa, "qa-itens-os@test.invalid");
        String item = json.writeValueAsString(Map.of("ordemServicoId", id, "descricao", "Mão de obra",
                "quantidade", 2, "valorUnitario", 10, "valorTotal", 1, "valorFinal", 1, "descontoPercentual", 10));
        var resposta = mvc.perform(post("/v1/itens-os-servicos").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(item))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.valorFinal").value(18)).andReturn();
        long itemId = json.readTree(resposta.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(jdbc.queryForObject("select valor_total from ordens_servico where id=?", BigDecimal.class, id))
                .isEqualByComparingTo("18.00");
        int versao = jdbc.queryForObject("select versao from ordens_servico where id=?", Integer.class, id);
        mvc.perform(put("/v1/ordens-servico/{id}/status", id).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("statusId", statusFinal, "versao", versao))))
                .andExpect(status().isOk());
        mvc.perform(delete("/v1/itens-os-servicos/{id}", itemId).header("Authorization", token))
                .andExpect(status().isConflict());
    }

    @Test
    void aberturaComAtividadeValidaResponsavelDatasEVinculo() throws Exception {
        long empresa = company("AB");
        long outra = company("OU");
        long cliente = cliente(empresa);
        long veiculo = veiculo(empresa, cliente);
        long responsavel = funcionario(empresa, "ATIVO");
        long inativo = funcionario(empresa, "INATIVO");
        long externo = funcionario(outra, "ATIVO");
        long aberta = criarStatus(empresa, "ABERTA", false);
        long finalizada = criarStatus(empresa, "FINALIZADA", true);
        String token = "Bearer " + login(empresa, "qa-abertura-os@test.invalid");
        mvc.perform(get("/v1/ordens-servico/abertura/opcoes").header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.responsaveis.length()").value(1))
                .andExpect(jsonPath("$.data.responsaveis[0].id").value(responsavel));

        var dados = new java.util.HashMap<String, Object>();
        dados.put("empresaId", empresa);
        dados.put("numeroOS", "OS-ATIVIDADE-QA");
        dados.put("clienteId", cliente);
        dados.put("veiculoId", veiculo);
        dados.put("statusId", aberta);
        dados.put("tipoOS", "MANUTENCAO");
        dados.put("valorTotal", 0);
        dados.put("dataAbertura", "2026-10-01T08:30:00");
        dados.put("dataPromessa", "2026-10-01T10:45:00");
        dados.put("quilometragemEntrada", 0);
        dados.put("nivelCombustivelEntrada", "MEIO");
        var abertura = Map.of("ordem", dados, "gerarAtividade", true);
        for (long id : new long[] { inativo, externo }) {
            dados.put("consultorResponsavelId", id);
            mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                    .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(abertura)))
                    .andExpect(status().isUnprocessableEntity());
        }
        dados.put("consultorResponsavelId", responsavel);
        dados.put("dataPromessa", "2026-10-01T07:00:00");
        mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(abertura)))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id=?", Integer.class, empresa)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=?", Integer.class, empresa)).isZero();
        dados.put("dataPromessa", "2026-10-01T10:45:00");
        String corpo = json.writeValueAsString(abertura);
        var criada = mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(corpo)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.nivelCombustivelEntrada").value("MEIO"))
                .andExpect(jsonPath("$.data.consultorResponsavelId").value(responsavel)).andReturn();
        long osId = json.readTree(criada.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(corpo)).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("""
                select count(*) from patio_atividades where empresa_id=? and ordem_servico_id=?
                    and orcamentista_id=? and data_entrada=timestamp '2026-10-01 08:30'
                """, Integer.class, empresa, osId, responsavel)).isEqualTo(1);

        dados.remove("veiculoId");
        dados.remove("dataPromessa");
        dados.put("numeroOS", "OS-SEM-VEICULO-QA");
        mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(
                        Map.of("ordem", dados, "gerarAtividade", false))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.veiculoId").doesNotExist());
        dados.put("numeroOS", "OS-STATUS-INVALIDO");
        dados.put("statusId", finalizada);
        mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(
                        Map.of("ordem", dados, "gerarAtividade", false))))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void conclusaoRepetidaNaoDuplicaFaturaNemReabreOrdem() throws Exception {
        long empresa = company("FE");
        long cliente = cliente(empresa);
        long aberta = criarStatus(empresa, "ABERTA", false);
        long finalizada = criarStatus(empresa, "FINALIZADA", true);
        long id = os(empresa, cliente, null);
        jdbc.update("update ordens_servico set status_id=? where id=?", aberta, id);
        String numero = jdbc.queryForObject("select numero_os from ordens_servico where id=?", String.class, id);
        String token = "Bearer " + login(empresa, "qa-fechamento-os@test.invalid");
        var dados = new java.util.HashMap<>(Map.of("empresaId", empresa, "numeroOS", numero,
                "statusId", finalizada, "tipoOS", "MANUTENCAO", "valorTotal", 10));
        for (int i = 0; i < 2; i++) {
            mvc.perform(put("/v1/ordens-servico/{id}", id).header("Authorization", token)
                    .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dados)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.statusId").value(finalizada));
        }
        dados.put("statusId", aberta);
        mvc.perform(put("/v1/ordens-servico/{id}", id).header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dados)))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from fin_faturas where empresa_id=? and ordem_servico_id=?",
                Integer.class, empresa, id)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select data_fechamento is not null from ordens_servico where id=?",
                Boolean.class, id)).isTrue();
        mvc.perform(delete("/v1/ordens-servico/{id}", id).header("Authorization", token))
                .andExpect(status().isConflict());
    }

    private long funcionario(long empresa, String status) {
        return jdbc.queryForObject("""
                insert into funcionarios (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Orçamentista de teste',current_date,?,now(),0) returning id
                """, Long.class, empresa, "OS-" + status, status);
    }

    private long criarStatus(long empresa, String codigo, boolean finaliza) {
        return jdbc.queryForObject("""
                insert into status_os (empresa_id,nome,codigo,finaliza_os,ativo)
                values (?,?,?,?,true) returning id
                """, Long.class, empresa, codigo, codigo, finaliza);
    }

    @Test
    void jwtDaEmpresaAIsolaLeituraEdicaoExclusaoEReferencias() throws Exception {
        long a = company("A");
        long b = company("B");
        long clienteA = cliente(a);
        long clienteB = cliente(b);
        long veiculoB = veiculo(b, clienteB);
        long osB = os(b, clienteB, veiculoB);
        long osA = os(a, clienteA, null);
        long itemB = jdbc.queryForObject("insert into itens_os_servicos (ordem_servico_id, valor_unitario, valor_total, valor_final, data_cadastro) values (?, 10, 10, 10, now()) returning id", Long.class, osB);
        String tokenA = login(a, "a-os@test.invalid");
        String tokenB = login(b, "b-os@test.invalid");
        String viewer = loginWithoutCapability(a, "viewer-os@test.invalid");

        mvc.perform(get("/v1/ordens-servico/{id}", osA).header("Authorization", "Bearer " + viewer))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/ordens-servico/empresa/{id}", b).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(b, clienteB, veiculoB, "BAD-TENANT")))
                .andExpect(status().isForbidden());

        mvc.perform(get("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/public/ordem-servico/{id}", osB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/public/ordem-servico/{id}", osB))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, clienteA, null, "CROSS")))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/itens-os-servicos/{id}", itemB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/v1/itens-os-servicos/{id}", itemB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/ordens-servico/cliente/{id}", clienteB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, clienteB, veiculoB, "BAD-CREATE")))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, clienteA, veiculoB, "BAD-VEHICLE")))
                .andExpect(status().isNotFound());
        mvc.perform(put("/v1/ordens-servico/{id}", osA).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, clienteB, veiculoB, "BAD-UPDATE")))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select numero_os from ordens_servico where id=?", String.class, osA)).isNotEqualTo("BAD-UPDATE");
        assertThat(jdbc.queryForObject("select numero_os from ordens_servico where id=?", String.class, osB)).isNotEqualTo("CROSS");

        mvc.perform(get("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(osB));
        mvc.perform(put("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenB)
                .contentType(MediaType.APPLICATION_JSON).content(payload(b, clienteB, veiculoB, "OWN-UPDATE")))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select numero_os from ordens_servico where id=?", String.class, osB)).isEqualTo("OWN-UPDATE");
        mvc.perform(delete("/v1/itens-os-servicos/{id}", itemB).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where id=?", Integer.class, osB)).isZero();
    }

    private long company(String suffix) {
        long id = jdbc.queryForObject("""
                insert into empresa (cnpj, nome_fantasia, ativo, data_cadastro) values (?,?,true,now()) returning id
                """, Long.class, suffix + Long.toString(System.nanoTime(), 36), "QA Ordem " + suffix);
        jdbc.update("""
                insert into assinaturas_empresas
                  (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status, subscription_ends_at)
                select ?, id, current_date, current_date + 30, 0, 'ATIVO', now() + interval '30 days'
                from planos_assinatura where nivel=3 and ativo
                """, id);
        return id;
    }
    private long cliente(long empresa) {
        return jdbc.queryForObject("insert into cliente (empresa_id, tipo_cliente, nome_completo, data_cadastro) values (?, 'PESSOA_FISICA', 'Cliente teste', now()) returning id", Long.class, empresa);
    }
    private long veiculo(long empresa, long cliente) {
        return jdbc.queryForObject("insert into veiculos (empresa_id, cliente_id, placa, data_cadastro) values (?, ?, ?, now()) returning id", Long.class,
                empresa, cliente, "T" + Long.toString(System.nanoTime(), 36).substring(0, 6));
    }
    private long os(long empresa, long cliente, Long veiculo) {
        return jdbc.queryForObject("insert into ordens_servico (empresa_id, numero_os, cliente_id, veiculo_id, tipo_os, valor_total, data_cadastro) values (?, ?, ?, ?, 'MANUTENCAO', 10, now()) returning id", Long.class,
                empresa, "OS-" + Long.toString(System.nanoTime(), 36), cliente, veiculo);
    }
    private String login(long empresa, String email) throws Exception {
        return loginWithRole(empresa, email, "ADMIN");
    }
    private String loginWithoutCapability(long empresa, String email) throws Exception {
        return loginWithRole(empresa, email, "OS_SEM_PERMISSAO");
    }
    private String loginWithRole(long empresa, String email, String role) throws Exception {
        var admin = funcoes.save(TestDataBuilder.umGrupoUsuario().comNome(role).comEmpresaId(empresa).build());
        var usuario = TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode("senha123")).comGrupo(admin).build();
        usuario.setLogin(email.substring(0, email.indexOf('@')));
        usuarios.save(usuario);
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
    private String payload(long empresa, long cliente, Long veiculo, String numero) throws Exception {
        Map<String, Object> body = new java.util.HashMap<>();
        body.put("empresaId", empresa);
        body.put("numeroOS", numero);
        body.put("clienteId", cliente);
        body.put("tipoOS", "MANUTENCAO");
        body.put("valorTotal", BigDecimal.TEN);
        if (veiculo != null) body.put("veiculoId", veiculo);
        return json.writeValueAsString(body);
    }
}
