package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.ObjectMapper;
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
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class FornecedorTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void documentosDuplicadosOuInvalidosSaoBloqueadosPorTenant() throws Exception {
        long a = empresa("A");
        long b = empresa("B");
        String tokenA = login(a, "a" + a + "@fornecedor.t", "ADMIN");
        String tokenB = login(b, "b" + b + "@fornecedor.t", "ADMIN");

        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11222333000181")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.classificacao").value("OUTROS"));
        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11.222.333/0001-81")))
                .andExpect(status().isConflict());
        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + tokenB)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(b, "11222333000181")))
                .andExpect(status().isCreated());
        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(b, "52998224725")))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "00000000000000")))
                .andExpect(status().isUnprocessableEntity());
        String cepRuim = json.writeValueAsString(Map.of("empresaId", a,
                "tipoPessoa", "JURIDICA", "nomeFantasia", "Fornecedor", "cnpj", "11222333000181",
                "cep", "000"));
        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(cepRuim))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void importacaoDoCentroPersisteCamposCompletosEAplicaTenantEPermissao() throws Exception {
        long empresaA = empresa("CSV-A");
        long empresaB = empresa("CSV-B");
        String adminA = login(empresaA, "csv" + empresaA + "@fornecedor.t", "ADMIN");
        String adminB = login(empresaB, "csv" + empresaB + "@fornecedor.t", "ADMIN");
        String leitorA = login(empresaA, "leitor" + empresaA + "@fornecedor.t", "LEITOR");
        Map<String, Object> linha = Map.ofEntries(
                Map.entry("tipoPessoa", "JURIDICA"), Map.entry("cpf", ""), Map.entry("cnpj", "11222333000181"),
                Map.entry("razaoSocial", "Auto Peças CSV Ltda"), Map.entry("nomeFantasia", "Auto Peças CSV"),
                Map.entry("email", "compras@autop.csv"), Map.entry("classificacao", "B"),
                Map.entry("inscricaoEstadual", "ISENTO"), Map.entry("celular", "81999990000"),
                Map.entry("telefone", "8133330000"), Map.entry("cep", "50000000"),
                Map.entry("logradouro", "Rua da Oficina"), Map.entry("numero", "42"),
                Map.entry("complemento", "Sala 3"), Map.entry("bairro", "Centro"),
                Map.entry("cidade", "Recife"), Map.entry("uf", "PE"),
                Map.entry("observacoes", "Fornecedor importado pelo centro de Importações"));
        Map<String, Object> emailInvalido = new java.util.LinkedHashMap<>(linha);
        emailInvalido.put("razaoSocial", "Fornecedor com email inválido");
        emailInvalido.put("email", "sem-arroba");
        mvc.perform(post("/v1/fornecedores/referencia/importar")
                .header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(java.util.List.of(emailInvalido))))
            .andExpect(status().isUnprocessableEntity());
        Map<String, Object> ufInvalida = new java.util.LinkedHashMap<>(linha);
        ufInvalida.put("razaoSocial", "Fornecedor com UF inválida");
        ufInvalida.put("uf", "ZZ");
        mvc.perform(post("/v1/fornecedores/referencia/importar")
                .header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(java.util.List.of(ufInvalida))))
            .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select count(*) from fornecedores where empresa_id=?",
                Long.class, empresaA)).isZero();
        var importacao = mvc.perform(post("/v1/fornecedores/referencia/importar")
                .header("Authorization", "Bearer " + adminA)
                .header("X-Importacao-Arquivo", "fornecedores.csv")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(java.util.List.of(linha))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.importados").value(1)).andReturn();
        long execucaoId = json.readTree(importacao.getResponse().getContentAsString()).path("data").path("execucaoId").asLong();
        assertThat(jdbc.queryForObject("select status from importacoes_execucoes where id=?", String.class, execucaoId))
            .isEqualTo("CONCLUIDA");
        assertThat(jdbc.queryForObject("select nome_arquivo from importacoes_execucoes where id=?", String.class, execucaoId))
            .isEqualTo("fornecedores.csv");
        long fornecedorId = jdbc.queryForObject("select id from fornecedores where empresa_id=? and cnpj=?",
                Long.class, empresaA, "11222333000181");
        mvc.perform(get("/v1/fornecedores/{id}", fornecedorId)
                .header("Authorization", "Bearer " + adminA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.nomeFantasia").value("Auto Peças CSV"))
            .andExpect(jsonPath("$.data.emailPrincipal").value("compras@autop.csv"))
            .andExpect(jsonPath("$.data.classificacao").value("B"))
            .andExpect(jsonPath("$.data.celularPrincipal").value("81999990000"))
            .andExpect(jsonPath("$.data.telefonePrincipal").value("8133330000"))
            .andExpect(jsonPath("$.data.inscricaoEstadual").value("ISENTO"))
            .andExpect(jsonPath("$.data.logradouro").value("Rua da Oficina"))
            .andExpect(jsonPath("$.data.numero").value("42"))
            .andExpect(jsonPath("$.data.complemento").value("Sala 3"))
            .andExpect(jsonPath("$.data.bairro").value("Centro"))
            .andExpect(jsonPath("$.data.cidade").value("Recife"))
            .andExpect(jsonPath("$.data.estado").value("PE"))
            .andExpect(jsonPath("$.data.observacoes").value("Fornecedor importado pelo centro de Importações"));
        mvc.perform(get("/v1/fornecedores/{id}", fornecedorId)
                .header("Authorization", "Bearer " + adminB))
            .andExpect(status().isForbidden());
        mvc.perform(post("/v1/fornecedores/referencia/importar")
                .header("Authorization", "Bearer " + leitorA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(java.util.List.of(linha))))
            .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("select count(*) from fornecedores where empresa_id=? and cnpj=?",
                Long.class, empresaA, "11222333000181")).isEqualTo(1L);

        Map<String, Object> semDocumento = new java.util.LinkedHashMap<>(linha);
        semDocumento.put("cnpj", "");
        semDocumento.put("razaoSocial", "Fornecedor deve sofrer rollback");
        mvc.perform(post("/v1/fornecedores/referencia/importar")
                .header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(java.util.List.of(semDocumento, linha))))
            .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from fornecedores where empresa_id=?",
                Long.class, empresaA)).isEqualTo(1L);
    }

    @Test
    void inativacaoPreservaPedidoHistoricoEImpedeNovaCompra() throws Exception {
        long a = empresa("A");
        long b = empresa("B");
        String tokenA = login(a, "purchase" + a + "@fornecedor.t", "ADMIN");
        String tokenB = login(b, "purchase" + b + "@fornecedor.t", "ADMIN");
        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11222333000181")))
                .andExpect(status().isCreated());
        long supplier = jdbc.queryForObject(
                "SELECT id FROM fornecedores WHERE empresa_id=? AND cnpj=?", Long.class, a, "11222333000181");
        String order = json.writeValueAsString(Map.of(
                "empresaId", a, "fornecedorId", supplier, "responsavel", "Comprador"));
        mvc.perform(post("/v1/pedidos-fornecedor").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(order))
                .andExpect(status().isCreated());

        mvc.perform(get("/v1/fornecedores/{id}", supplier).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/v1/fornecedores/{id}", supplier).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/fornecedores").param("empresaId", Long.toString(b))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(delete("/v1/fornecedores/{id}", supplier).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isConflict());
        var inativo = json.readTree(supplier(a, "11222333000181"));
        ((com.fasterxml.jackson.databind.node.ObjectNode) inativo).put("ativo", false);
        mvc.perform(put("/v1/fornecedores/{id}", supplier).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(inativo.toString()))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT ativo FROM fornecedores WHERE id=?", Boolean.class, supplier))
                .isFalse();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM pedidos_fornecedor WHERE fornecedor_id=?",
                Long.class, supplier)).isEqualTo(1L);
        mvc.perform(post("/v1/pedidos-fornecedor").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(order))
                .andExpect(status().isConflict());
        mvc.perform(get("/v1/fornecedores/{id}/historico", supplier)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").isNumber());
        mvc.perform(get("/v1/fornecedores/{id}/historico", supplier)
                .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("""
            SELECT COUNT(*) FROM logs_alteracoes
             WHERE empresa_id=? AND registro_id=? AND contexto_operacao='ADM-008'
              AND campos_alterados LIKE '%ativo%'
            """, Long.class, a, supplier)).isGreaterThan(0L);
    }

    @Test
    void usuarioSemPermissaoNaoEditaEConflitoDeVersaoRetorna409() throws Exception {
        long a = empresa("A");
        String token = login(a, "admin" + a + "@fornecedor.t", "ADMIN");
        String viewer = login(a, "viewer" + a + "@fornecedor.t", "LEITOR");
        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11222333000181")))
                .andExpect(status().isCreated());
        long supplier = jdbc.queryForObject("SELECT id FROM fornecedores WHERE empresa_id=?",
                Long.class, a);
        mvc.perform(put("/v1/fornecedores/{id}", supplier)
                .header("Authorization", "Bearer " + viewer)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11222333000181")))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/fornecedores/{id}", supplier).header("Authorization", "Bearer " + token)
                .header("If-Match", "-1")
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11222333000181")))
                .andExpect(status().isConflict());
        mvc.perform(get("/v1/fornecedores").header("Authorization", "Bearer " + token)
                .param("empresaId", Long.toString(a)).param("ativo", "true")
                .param("cidade", "Recife").param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));
    }

    @Test
    @org.springframework.test.context.jdbc.Sql(scripts="/sql/fornecedor_referencia_test_schema.sql")
    void contatosReaisSaoIsoladosPorEmpresaEAuditados() throws Exception {
        long a = empresa("A");
        long b = empresa("B");
        String tokenA = login(a, "contatoA" + a + "@fornecedor.t", "ADMIN");
        String tokenB = login(b, "contatoB" + b + "@fornecedor.t", "ADMIN");
        mvc.perform(post("/v1/fornecedores")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11222333000181")))
                .andExpect(status().isCreated());
        long fornecedor = jdbc.queryForObject(
                "SELECT id FROM fornecedores WHERE empresa_id=?", Long.class, a);
        String contato = json.writeValueAsString(Map.of(
                "nome", "Atendimento", "sexo", "MASCULINO", "contatoPrincipal", true,
                "meios", java.util.List.of(Map.of("tipo", "CELULAR",
                        "valor", "81999999999", "whatsapp", true))));
        mvc.perform(post("/v1/fornecedores/referencia/{id}/contatos", fornecedor)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(contato))
                .andExpect(status().isCreated());
        mvc.perform(get("/v1/fornecedores/referencia/{id}/contatos", fornecedor)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].nome").value("Atendimento"))
                .andExpect(jsonPath("$.data[0].estrangeiro").value(false));
        mvc.perform(get("/v1/fornecedores/referencia/{id}/contatos", fornecedor)
                .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject(
                "select count(*) from contatos_fornecedor where fornecedor_id=? and empresa_id=?",
                Long.class, fornecedor,a)).isEqualTo(1L);
        assertThat(jdbc.queryForObject(
                "select count(*) from meios_contato_fornecedor where empresa_id=?",
                Long.class,a)).isEqualTo(1L);
        assertThat(jdbc.queryForObject("""
            select count(*) from logs_alteracoes where empresa_id=? and
                tabela_afetada='contatos_fornecedor' and contexto_operacao='ADM-008'
            """, Long.class,a)).isGreaterThan(0L);
    }

    @Test
    void filtrosDeDocumentoENomeSaoIndependentes() throws Exception {
        long a = empresa("A");
        String token = login(a, "filtros" + a + "@fornecedor.t", "ADMIN");
        mvc.perform(post("/v1/fornecedores")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11222333000181")))
                .andExpect(status().isCreated());
        mvc.perform(get("/v1/fornecedores").param("empresaId", Long.toString(a))
                .param("nome","Fornecedor Automotivo Ltda")
                .param("documento","11.222.333/0001-81")
                .header("Authorization","Bearer "+token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));
        mvc.perform(get("/v1/fornecedores").param("empresaId", Long.toString(a))
                .param("nome","Fornecedor Inexistente")
                .param("documento","11.222.333/0001-81")
                .header("Authorization","Bearer "+token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/v1/fornecedores").param("empresaId", Long.toString(a))
                .param("search", "11.222.333/0001-81").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));
        mvc.perform(post("/v1/fornecedores").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(supplier(a, "11@222333000181")))
                .andExpect(status().isUnprocessableEntity());
    }

    private String supplier(long empresa, String cnpj) throws Exception {
        return json.writeValueAsString(Map.of(
                "empresaId", empresa, "tipoPessoa", "JURIDICA",
                "nomeFantasia", "Fornecedor Automotivo", "razaoSocial", "Fornecedor Automotivo Ltda",
                "cnpj", cnpj, "cidade", "Recife", "estado", "PE", "ativo", true));
    }

    private long empresa(String suffix) {
        String document = suffix + "-" + Long.toString(System.nanoTime(), 36);
        long id = jdbc.queryForObject("""
                INSERT INTO empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro)
                VALUES (?, ?, ?, true, now()) RETURNING id
                """, Long.class, document, "Empresa " + suffix, "Empresa " + suffix);
        int assinaturas = jdbc.update("""
                INSERT INTO assinaturas_empresas (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status)
                SELECT ?, id, current_date, current_date + 30, 0, 'ATIVO'
                  FROM planos_assinatura WHERE nivel = 3 AND ativo ORDER BY id LIMIT 1
                """, id);
        assertThat(assinaturas).isEqualTo(1);
        return id;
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
