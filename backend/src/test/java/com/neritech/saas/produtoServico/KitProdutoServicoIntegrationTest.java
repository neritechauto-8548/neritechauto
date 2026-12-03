package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.JsonNode;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
class KitProdutoServicoIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void crudIsolaTenantsRestringePermissoesEPreservaCascade() throws Exception {
        long empresaA = empresa("KIT-A");
        long empresaB = empresa("KIT-B");
        long pecaA = produto(empresaA, "KIT-A");
        long pecaB = produto(empresaB, "KIT-B");
        long servicoA = servico(empresaA, "KIT-A");
        servico(empresaB, "KIT-B");
        String adminA = login(empresaA, "kit-admin-a-" + empresaA + "@t.co", "ADMIN");
        String adminB = login(empresaB, "kit-admin-b-" + empresaB + "@t.co", "ADMIN");
        String leitorA = login(empresaA, "kit-reader-a-" + empresaA + "@t.co", "LEITOR");

        mvc.perform(get("/v1/kits").param("empresaId", Long.toString(empresaA))
                .header("Authorization", "Bearer " + adminA))
                .andExpect(status().isOk());
        mvc.perform(get("/v1/kits").param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + adminA))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/kits").param("empresaId", Long.toString(empresaA)))
                .andExpect(status().isForbidden());

        MvcResult criacao = mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request(" Kit A ", 12.5,
                        item("PECA", pecaA, 2, 5), item("SERVICO", servicoA, 1.5, 10))))
                .andExpect(status().isCreated()).andReturn();
        long kitA = json.readTree(criacao.getResponse().getContentAsString()).path("data").path("id").asLong();
        long kitB = criarKit(adminB, "Kit B", pecaB);
        assertThat(json.readTree(criacao.getResponse().getContentAsString()).path("data").path("itens").size()).isEqualTo(2);
        MvcResult listagem = mvc.perform(get("/v1/kits").param("empresaId", Long.toString(empresaA))
                .param("busca", "Kit A").param("page", "0").param("size", "10")
                .header("Authorization", "Bearer " + adminA))
                .andExpect(status().isOk()).andReturn();
        JsonNode resultadoBusca = json.readTree(listagem.getResponse().getContentAsString()).path("data");
        assertThat(resultadoBusca.path("totalElements").asInt()).isEqualTo(1);
        assertThat(resultadoBusca.path("content").get(0).path("descricao").asText()).isEqualTo("Kit A");
        mvc.perform(get("/v1/kits/{id}", kitA).header("Authorization", "Bearer " + adminA))
                .andExpect(status().isOk());
        mvc.perform(get("/v1/kits/{id}", kitB).header("Authorization", "Bearer " + adminA))
                .andExpect(status().isNotFound());
        mvc.perform(put("/v1/kits/{id}", kitA).header("Authorization", "Bearer " + adminB)
                .contentType(MediaType.APPLICATION_JSON).content(request("Invasão", 0, item("PECA", pecaB, 1, 0))))
                .andExpect(status().isNotFound());

        String alteracao = request("Kit A atualizado", -100,
                item("SERVICO", servicoA, 0.001, 100));
        MvcResult atualizacao = mvc.perform(put("/v1/kits/{id}", kitA)
                .header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(alteracao))
                .andExpect(status().isOk()).andReturn();
        JsonNode kitAtualizado = json.readTree(atualizacao.getResponse().getContentAsString()).path("data");
        assertThat(kitAtualizado.path("descricao").asText()).isEqualTo("Kit A atualizado");
        assertThat(kitAtualizado.path("acrescimoPercentual").decimalValue()).isEqualByComparingTo("-100");
        assertThat(kitAtualizado.path("itens").size()).isEqualTo(1);
        assertThat(kitAtualizado.path("itens").get(0).path("tipoItem").asText()).isEqualTo("SERVICO");
        assertThat(kitAtualizado.path("itens").get(0).path("itemId").asLong()).isEqualTo(servicoA);
        assertThat(kitAtualizado.path("itens").get(0).path("quantidade").decimalValue()).isEqualByComparingTo("0.001");
        assertThat(jdbc.queryForObject("select count(*) from itens_kits_produtos_servicos where kit_id = ?", Integer.class, kitA)).isEqualTo(1);

        mvc.perform(get("/v1/kits/{id}", kitA).header("Authorization", "Bearer " + leitorA))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + leitorA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Sem permissão", 0, item("PECA", pecaA, 1, 0))))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/kits/{id}", kitA).header("Authorization", "Bearer " + leitorA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Sem permissão", 0, item("PECA", pecaA, 1, 0))))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/v1/kits/{id}", kitA).header("Authorization", "Bearer " + leitorA))
                .andExpect(status().isForbidden());

        mvc.perform(delete("/v1/kits/{id}", kitA).header("Authorization", "Bearer " + adminA))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from kits_produtos_servicos where id = ?", Integer.class, kitA)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from itens_kits_produtos_servicos where kit_id = ?", Integer.class, kitA)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from kits_produtos_servicos where id = ?", Integer.class, kitB)).isEqualTo(1);
    }

    @Test
    void validaLimitesDuplicidadeEReferenciasAntesDePersistir() throws Exception {
        long empresaA = empresa("KIT-VALID-A");
        long empresaB = empresa("KIT-VALID-B");
        long pecaA = produto(empresaA, "KIT-VALID-A");
        long pecaB = produto(empresaB, "KIT-VALID-B");
        long servicoB = servico(empresaB, "KIT-VALID-B");
        String adminA = login(empresaA, "kit-validation-" + empresaA + "@t.co", "ADMIN");

        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request(" ", 0, item("PECA", pecaA, 1, 0))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("x".repeat(256), 0, item("PECA", pecaA, 1, 0))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Percentual inválido", 100.01, item("PECA", pecaA, 1, 0))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Quantidade inválida", 0, item("PECA", pecaA, 0, 0))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Sem itens", 0)))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Percentual do item", 0,
                        item("PECA", pecaA, 1, 100.01))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Duplicado", 0,
                        item("PECA", pecaA, 1, 0), item("PECA", pecaA, 2, 0))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Tipo inválido", 0, item("OUTRO", pecaA, 1, 0))))
                .andExpect(status().isBadRequest());

        int antes = jdbc.queryForObject("select count(*) from kits_produtos_servicos where empresa_id = ?", Integer.class, empresaA);
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Referência cruzada", 0, item("PECA", pecaB, 1, 0))))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Serviço de outra empresa", 0,
                        item("SERVICO", servicoB, 1, 0))))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(request("Rollback ao falhar item", 0,
                        item("PECA", pecaA, 1, 0), item("PECA", pecaB, 1, 0))))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select count(*) from kits_produtos_servicos where empresa_id = ?", Integer.class, empresaA)).isEqualTo(antes);

        long valido = criarKit(adminA, "Limite permitido", pecaA, 0.001, -100, 100);
        assertThat(jdbc.queryForObject("select count(*) from itens_kits_produtos_servicos where kit_id = ?", Integer.class, valido)).isEqualTo(1);
    }

    private long criarKit(String token, String descricao, long produto) throws Exception {
        return criarKit(token, descricao, produto, 1, 0, 0);
    }

    private long criarKit(String token, String descricao, long produto, double quantidade,
            double acrescimoKit, double acrescimoItem) throws Exception {
        MvcResult resposta = mvc.perform(post("/v1/kits").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(request(descricao, acrescimoKit, item("PECA", produto, quantidade, acrescimoItem))))
                .andExpect(status().isCreated()).andReturn();
        return json.readTree(resposta.getResponse().getContentAsString()).path("data").path("id").asLong();
    }

    @SafeVarargs
    private final String request(String descricao, double acrescimo, Map<String, Object>... itens) throws Exception {
        return json.writeValueAsString(Map.of("descricao", descricao, "acrescimoPercentual", acrescimo, "itens", List.of(itens)));
    }

    private Map<String, Object> item(String tipo, long id, double quantidade, double acrescimo) {
        return Map.of("tipoItem", tipo, "itemId", id, "quantidade", quantidade, "acrescimoPercentual", acrescimo);
    }

    private long empresa(String suffix) {
        return comAssinaturaAtiva(jdbc, jdbc.queryForObject(
                "insert into empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro) values (?, ?, ?, true, now()) returning id",
                Long.class, "K" + Long.toString(System.nanoTime(), 36), "Empresa " + suffix, "Empresa " + suffix));
    }

    private long produto(long empresa, String suffix) {
        return jdbc.queryForObject(
                "insert into produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, ativo, data_cadastro, versao) values (?, ?, ?, 5, 10, true, now(), 0) returning id",
                Long.class, empresa, "KIT-" + suffix + "-" + Long.toString(System.nanoTime(), 36), "Peça " + suffix);
    }

    private long servico(long empresa, String suffix) {
        return jdbc.queryForObject(
                "insert into servicos (empresa_id, nome, preco_base, ativo, data_cadastro, data_atualizacao, custo, codigo) values (?, ?, 10, true, now(), now(), 5, ?) returning id",
                Long.class, empresa, "Serviço " + suffix, "SVC-" + Long.toString(System.nanoTime(), 36));
    }

    private String login(long empresa, String email, String role) throws Exception {
        var funcao = funcoes.save(TestDataBuilder.umGrupoUsuario().comNome(role).comEmpresaId(empresa).build());
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode("senha123")).comGrupo(funcao).build());
        MvcResult resposta = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(resposta.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
