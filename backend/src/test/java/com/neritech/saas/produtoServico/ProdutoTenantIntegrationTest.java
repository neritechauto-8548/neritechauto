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
import org.springframework.mock.web.MockMultipartFile;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;
import java.util.HashMap;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class ProdutoTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void produtoApiIsolaEmpresasEExigePermissoesPorAcao() throws Exception {
        long empresaA = empresa("A");
        long empresaB = empresa("B");
        long produtoA = produto(empresaA, "A");
        long produtoB = produto(empresaB, "B");
        String tokenA = login(empresaA, "a-produto-" + empresaA + "@t.co", "ADMIN");
        String tokenB = login(empresaB, "b-produto-" + empresaB + "@t.co", "ADMIN");
        String leitorA = login(empresaA, "l-produto-" + empresaA + "@t.co", "LEITOR");
        jdbc.update("insert into estoques (empresa_id, produto_id, quantidade_atual, preco_custo_lote, data_cadastro, data_atualizacao, status, versao) values (?, ?, 2, 3, now(), now(), 'ATIVO', 0)",
                empresaA, produtoA);
        jdbc.update("insert into estoques (empresa_id, produto_id, quantidade_atual, preco_custo_lote, data_cadastro, data_atualizacao, status, versao) values (?, ?, 4, 5, now(), now(), 'ATIVO', 0)",
                empresaB, produtoB);
        long categoriaB = jdbc.queryForObject(
                "insert into categorias_produtos (empresa_id, nome, ativo, data_cadastro, data_atualizacao, versao) values (?, ?, true, now(), now(), 0) returning id",
                Long.class, empresaB, "Categoria B " + produtoB);
        long unidadeB = jdbc.queryForObject(
                "insert into unidades_medida (empresa_id, nome, sigla, ativo, data_cadastro) values (?, ?, ?, true, now()) returning id",
                Long.class, empresaB, "Unidade B", "BX" + produtoB);

        mvc.perform(get("/v1/produtos/{id}", produtoA)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk());
        mvc.perform(get("/v1/produtos/{id}", produtoB)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());
        mvc.perform(get("/v1/produtos/{id}", produtoB)
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isOk());
        mvc.perform(get("/v1/produtos").param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/estoques/empresa/{empresaId}/produto/{produtoId}", empresaA, produtoA)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));
        mvc.perform(get("/v1/estoques/empresa/{empresaId}/produto/{produtoId}", empresaB, produtoB)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/estoques/empresa/{empresaId}/produto/{produtoId}", empresaB, produtoB)
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isOk());
        mvc.perform(get("/v1/movimentacoes-estoque/empresa/{empresaId}/produto/{produtoId}", empresaB, produtoB)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/movimentacoes-estoque/empresa/{empresaId}/produto/{produtoId}", empresaB, produtoB)
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isOk());

        String requestA = json.writeValueAsString(Map.of("empresaId", empresaA,
                "codigoInterno", "MOD-BLOQUEADA-" + produtoB, "nome", "Alteracao indevida",
                "precoCusto", 5, "precoVenda", 10));
        mvc.perform(get("/v1/produtos/{id}", produtoA)
                .header("Authorization", "Bearer " + leitorA)).andExpect(status().isForbidden());
        mvc.perform(post("/v1/produtos").header("Authorization", "Bearer " + leitorA)
                .contentType(MediaType.APPLICATION_JSON).content(requestA))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/produtos/{id}", produtoA)
                .header("Authorization", "Bearer " + leitorA)
                .contentType(MediaType.APPLICATION_JSON).content(requestA))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/produtos/{id}/duplicar", produtoA)
                .header("Authorization", "Bearer " + leitorA)).andExpect(status().isForbidden());
        mvc.perform(multipart("/v1/produtos/{id}/foto", produtoA)
                .file(new MockMultipartFile("file", "foto.png", "image/png", new byte[]{1, 2, 3}))
                .header("Authorization", "Bearer " + leitorA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/produtos/{id}/foto", produtoA)
                .header("Authorization", "Bearer " + leitorA)).andExpect(status().isForbidden());
        mvc.perform(delete("/v1/produtos/{id}/foto", produtoA)
                .header("Authorization", "Bearer " + leitorA)).andExpect(status().isForbidden());
        mvc.perform(put("/v1/produtos/{id}", produtoB)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(requestA))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/produtos/{id}/duplicar", produtoB)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());

        String forgedB = json.writeValueAsString(Map.of("empresaId", empresaB,
                "codigoInterno", "INJETADO-B-" + produtoB, "nome", "Outro tenant",
                "precoCusto", 5, "precoVenda", 10));
        mvc.perform(post("/v1/produtos").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(forgedB))
                .andExpect(status().isForbidden());
        String fkCategoriaB = json.writeValueAsString(Map.of("empresaId", empresaA,
                "categoriaId", categoriaB, "codigoInterno", "FK-CAT-" + produtoB,
                "nome", "Referencia cruzada", "precoCusto", 5, "precoVenda", 10));
        mvc.perform(post("/v1/produtos").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(fkCategoriaB))
                .andExpect(status().isNotFound());
        String fkUnidadeB = json.writeValueAsString(Map.of("empresaId", empresaA,
                "unidadeMedidaId", unidadeB, "codigoInterno", "FK-UNIT-" + produtoB,
                "nome", "Referencia cruzada", "precoCusto", 5, "precoVenda", 10));
        mvc.perform(post("/v1/produtos").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(fkUnidadeB))
                .andExpect(status().isNotFound());

        Path fotoB = Path.of("uploads", "produtos", "fotos", "produto_" + produtoB + ".png");
        Files.deleteIfExists(fotoB);
        mvc.perform(multipart("/v1/produtos/{id}/foto", produtoB)
                .file(new MockMultipartFile("file", "foto.png", "image/png", new byte[]{1, 2, 3}))
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        assertThat(Files.exists(fotoB)).isFalse();
        mvc.perform(get("/v1/produtos/{id}/foto", produtoB)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());

        mvc.perform(delete("/v1/produtos/{id}", produtoA)
                .header("Authorization", "Bearer " + leitorA)).andExpect(status().isForbidden());
        mvc.perform(delete("/v1/produtos/{id}", produtoB)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        assertThat(jdbc.queryForObject("select count(*) from produtos where id=? and empresa_id=?",
                Integer.class, produtoB, empresaB)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from produtos where id=? and empresa_id=?",
                Integer.class, produtoA, empresaA)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select nome from produtos where id=?", String.class, produtoB))
                .isEqualTo("Produto B");
        assertThat(jdbc.queryForObject("select foto_principal_url from produtos where id=?",
                String.class, produtoB)).isNull();
        assertThat(jdbc.queryForObject("select count(*) from estoques where produto_id=?",
                Integer.class, produtoB)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from produtos where codigo_interno=?",
                Integer.class, "INJETADO-B-" + produtoB)).isZero();
        jdbc.update("insert into cst_produtos (produto_id, codigo, descricao) values (?, ?, ?)",
                produtoA, "QA-CST-" + produtoA, "Vínculo fiscal para proteção de exclusão");
        mvc.perform(delete("/v1/produtos/{id}", produtoA)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from produtos where id=?",
                Integer.class, produtoA)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from cst_produtos where produto_id=?",
                Integer.class, produtoA)).isEqualTo(1);
        jdbc.update("delete from cst_produtos where produto_id=?", produtoA);
        mvc.perform(delete("/v1/produtos/{id}", produtoA)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from produtos where id=?",
                Integer.class, produtoA)).isZero();
    }

    @Test
    void produtoPermitePersistirESubstituirSituacaoParaConsulta() throws Exception {
        long empresa = empresa("SITUACAO");
        String token = login(empresa, "situacao-produto-" + empresa + "@t.co", "ADMIN");

        Map<String, Object> produtoInativo = new HashMap<>();
        produtoInativo.put("empresaId", empresa);
        produtoInativo.put("codigoInterno", "INATIVO-CRIADO-" + empresa);
        produtoInativo.put("nome", "Peça criada inativa " + empresa);
        produtoInativo.put("tipoProduto", "PECA");
        produtoInativo.put("precoCusto", 1);
        produtoInativo.put("precoVenda", 2);
        produtoInativo.put("ativo", false);
        var criacaoInativa = mvc.perform(post("/v1/produtos")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(produtoInativo)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.ativo").value(false))
                .andReturn();
        long idCriadoInativo = json.readTree(criacaoInativa.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        Map<String, Object> produtoAtivo = new HashMap<>(produtoInativo);
        produtoAtivo.put("codigoInterno", "ATIVO-ALTERADO-" + empresa);
        produtoAtivo.put("nome", "Peça que será desativada " + empresa);
        produtoAtivo.put("ativo", true);
        var criacaoAtiva = mvc.perform(post("/v1/produtos")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(produtoAtivo)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.ativo").value(true))
                .andReturn();
        long idAtualizado = json.readTree(criacaoAtiva.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        produtoAtivo.put("ativo", false);
        mvc.perform(put("/v1/produtos/{id}", idAtualizado)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(produtoAtivo)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.ativo").value(false));

        mvc.perform(get("/v1/produtos")
                .param("empresaId", Long.toString(empresa))
                .param("tipoProduto", "PECA")
                .param("ativo", "false")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.content[*].ativo").value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is(false))));

        mvc.perform(get("/v1/produtos")
                .param("empresaId", Long.toString(empresa))
                .param("tipoProduto", "PECA")
                .param("ativo", "true")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        assertThat(jdbc.queryForObject("select ativo from produtos where id=?", Boolean.class, idCriadoInativo)).isFalse();
        assertThat(jdbc.queryForObject("select ativo from produtos where id=?", Boolean.class, idAtualizado)).isFalse();
    }

    @Test
    void produtoCrudPersistePrecosDadosFiscaisESaldoNoPostgresql() throws Exception {
        long empresa = empresa("CRUD");
        String token = login(empresa, "crud-produto-" + empresa + "@t.co", "ADMIN");
        long categoria = jdbc.queryForObject(
                "insert into categorias_produtos (empresa_id, nome, ativo, data_cadastro, data_atualizacao, versao) values (?, ?, true, now(), now(), 0) returning id",
                Long.class, empresa, "Categoria CRUD " + empresa);
        long unidade = jdbc.queryForObject(
                "insert into unidades_medida (empresa_id, nome, sigla, ativo, data_cadastro) values (?, ?, ?, true, now()) returning id",
                Long.class, empresa, "Unidade CRUD", "CR" + empresa);

        Map<String, Object> fiscal = new HashMap<>();
        fiscal.put("cfop", "5102");
        fiscal.put("ncm", "12345678");
        fiscal.put("cest", "1234567");
        fiscal.put("icmsOrigem", "0");
        Map<String, Object> payload = new HashMap<>();
        payload.put("empresaId", empresa);
        payload.put("categoriaId", categoria);
        payload.put("unidadeMedidaId", unidade);
        payload.put("codigoInterno", "CRUD-" + empresa);
        payload.put("codigoBarras", "789" + String.format("%010d", empresa));
        payload.put("nome", "Produto CRUD " + empresa);
        payload.put("marca", "QA");
        payload.put("tipoProduto", "PECA");
        payload.put("precoCompra", new BigDecimal("100.0000"));
        payload.put("descontoFornecedorPercentual", new BigDecimal("10.00"));
        payload.put("precoCusto", new BigDecimal("90.0000"));
        payload.put("margemLucroPercentual", new BigDecimal("25.00"));
        payload.put("precoVenda", new BigDecimal("112.50"));
        payload.put("quantidadeEstoque", new BigDecimal("7.00"));
        payload.put("estoqueMinimo", new BigDecimal("2.00"));
        payload.put("estoqueMaximo", new BigDecimal("20.00"));
        payload.put("pontoReposicao", new BigDecimal("3.00"));
        payload.put("controlaLote", true);
        payload.put("controlaValidade", true);
        payload.put("ncm", "12345678");
        payload.put("cest", "1234567");
        payload.put("origemProduto", "0");
        payload.put("enderecoEstoque", "A-01");
        payload.put("setor", "QA");
        payload.put("dataVencimento", "2027-12-31");
        payload.put("dadosFiscais", fiscal);

        var createdResponse = mvc.perform(post("/v1/produtos")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload)))
                .andExpect(status().isCreated()).andReturn();
        long produto = json.readTree(createdResponse.getResponse().getContentAsString()).path("data").path("id").asLong();
        long usuario = usuarios.findByEmailIgnoreCase("crud-produto-" + empresa + "@t.co").orElseThrow().getId();
        assertThat(jdbc.queryForObject("select count(*) from logs_alteracoes where empresa_id=? and tabela_afetada='produtos' and registro_id=? and operacao='INSERT'",
                Integer.class, empresa, produto)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select usuario_responsavel from logs_alteracoes where empresa_id=? and tabela_afetada='produtos' and registro_id=? and operacao='INSERT'",
                Long.class, empresa, produto)).isEqualTo(usuario);

        assertThat(jdbc.queryForObject("select preco_compra from produtos where id=?", BigDecimal.class, produto))
                .isEqualByComparingTo("100.0000");
        assertThat(jdbc.queryForObject("select preco_custo from produtos where id=?", BigDecimal.class, produto))
                .isEqualByComparingTo("90.0000");
        assertThat(jdbc.queryForObject("select preco_venda from produtos where id=?", BigDecimal.class, produto))
                .isEqualByComparingTo("112.50");
        assertThat(jdbc.queryForObject("select ponto_reposicao from produtos where id=?", BigDecimal.class, produto))
                .isEqualByComparingTo("3.00");
        assertThat(jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produto)).isEqualByComparingTo("7.00");
        assertThat(jdbc.queryForObject("select estoque_minimo from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produto)).isEqualByComparingTo("2.00");
        assertThat(jdbc.queryForObject("select estoque_maximo from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produto)).isEqualByComparingTo("20.00");
        assertThat(jdbc.queryForObject("select localizacao from estoques where empresa_id=? and produto_id=?",
                String.class, empresa, produto)).isEqualTo("A-01");
        assertThat(jdbc.queryForObject("select cfop from produtos_fiscais where produto_id=?", String.class, produto))
                .isEqualTo("5102");
        assertThat(jdbc.queryForObject("select cest from produtos_fiscais where produto_id=?", String.class, produto))
                .isEqualTo("1234567");

        var persistedResponse = mvc.perform(get("/v1/produtos/{id}", produto)
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.estoqueMinimo").value(2.0))
                .andExpect(jsonPath("$.data.controlaLote").value(true))
                .andExpect(jsonPath("$.data.quantidadeEstoque").value(7.0))
                .andExpect(jsonPath("$.data.dadosFiscais.icmsOrigem").value("0"))
                .andReturn();
        assertThat(json.readTree(persistedResponse.getResponse().getContentAsString()).path("data").path("precoVenda").decimalValue())
                .isEqualByComparingTo("112.50");

        payload.put("precoCusto", new BigDecimal("80.0000"));
        payload.put("precoVenda", new BigDecimal("120.00"));
        payload.put("quantidadeEstoque", new BigDecimal("9.00"));
        payload.put("estoqueMinimo", new BigDecimal("4.00"));
        payload.put("estoqueMaximo", new BigDecimal("30.00"));
        payload.put("enderecoEstoque", "B-02");
        payload.put("pontoReposicao", new BigDecimal("4.00"));
        fiscal.put("cest", "7654321");
        mvc.perform(put("/v1/produtos/{id}", produto)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.precoCusto").value(80.0))
                .andExpect(jsonPath("$.data.precoVenda").value(120.0))
                .andExpect(jsonPath("$.data.dadosFiscais.cest").value("7654321"));

        assertThat(jdbc.queryForObject("select preco_custo from produtos where id=?", BigDecimal.class, produto))
                .isEqualByComparingTo("80.0000");
        assertThat(jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produto)).isEqualByComparingTo("9.00");
        assertThat(jdbc.queryForObject("select estoque_minimo from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produto)).isEqualByComparingTo("4.00");
        assertThat(jdbc.queryForObject("select estoque_maximo from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produto)).isEqualByComparingTo("30.00");
        assertThat(jdbc.queryForObject("select localizacao from estoques where empresa_id=? and produto_id=?",
                String.class, empresa, produto)).isEqualTo("B-02");
        assertThat(jdbc.queryForObject("select cest from produtos_fiscais where produto_id=?", String.class, produto))
                .isEqualTo("7654321");
        assertThat(jdbc.queryForObject("select count(*) from logs_alteracoes where empresa_id=? and tabela_afetada='produtos' and registro_id=?",
                Integer.class, empresa, produto)).isEqualTo(2);
        mvc.perform(get("/v1/logs-alteracoes/produtos/{produtoId}", produto)
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].estoque").value(9.0))
                .andExpect(jsonPath("$.data[0].valorVenda").value(120.0))
                .andExpect(jsonPath("$.data[0].valorCompra").value(80.0))
                .andExpect(jsonPath("$.data[0].colaborador").isNotEmpty());

        Map<String, Object> requestReplicacao = Map.of(
                "nome", "Produto CRUD replicado " + empresa,
                "marca", "QA",
                "codigoFabricante", "REP-" + empresa,
                "codigoBarras", "789" + String.format("%010d", empresa + 100));
        var duplicateResponse = mvc.perform(post("/v1/produtos/{id}/duplicar", produto)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(requestReplicacao)))
                .andExpect(status().isCreated()).andReturn();
        long produtoDuplicado = json.readTree(duplicateResponse.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(produtoDuplicado).isNotEqualTo(produto);
        assertThat(jdbc.queryForObject("select codigo_interno from produtos where id=?", String.class, produtoDuplicado))
                .isNotEqualTo(jdbc.queryForObject("select codigo_interno from produtos where id=?", String.class, produto));
        assertThat(jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produtoDuplicado)).isEqualByComparingTo("0.00");
        assertThat(jdbc.queryForObject("select estoque_minimo from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produtoDuplicado)).isEqualByComparingTo("4.00");
        assertThat(jdbc.queryForObject("select estoque_maximo from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produtoDuplicado)).isEqualByComparingTo("30.00");
        assertThat(jdbc.queryForObject("select localizacao from estoques where empresa_id=? and produto_id=?",
                String.class, empresa, produtoDuplicado)).isEqualTo("B-02");

        mvc.perform(delete("/v1/produtos/{id}", produtoDuplicado)
                .header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        mvc.perform(delete("/v1/produtos/{id}", produto)
                .header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from produtos where id=?", Integer.class, produto)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from estoques where produto_id=?", Integer.class, produto)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from produtos_fiscais where produto_id=?", Integer.class, produto)).isZero();
    }

    @Test
    void filtroDeSituacaoIncluiProdutosComCamposOpcionaisNulos() throws Exception {
        long empresa = empresa("FILTRO");
        String token = login(empresa, "filtro-produto-" + empresa + "@t.co", "ADMIN");
        String marcador = "FILTRO-" + empresa;
        Map<String, Object> payload = Map.of(
                "empresaId", empresa,
                "codigoInterno", marcador,
                "nome", marcador,
                "marca", "QA",
                "tipoProduto", "PECA",
                "precoCusto", BigDecimal.ONE,
                "precoVenda", new BigDecimal("2.00"),
                "quantidadeEstoque", BigDecimal.ZERO);
        var respostaCriacao = mvc.perform(post("/v1/produtos")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload)))
                .andExpect(status().isCreated()).andReturn();
        long produto = json.readTree(respostaCriacao.getResponse().getContentAsString()).path("data").path("id").asLong();

        mvc.perform(get("/v1/produtos")
                .header("Authorization", "Bearer " + token)
                .param("empresaId", String.valueOf(empresa))
                .param("search", marcador)
                .param("ativo", "true")
                .param("tipoProduto", "PECA")
                .param("page", "0")
                .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(produto));
    }

    @Test
    void fotoValidaFormatoTamanhoLeituraRemocaoEIsolamentoDoTenant() throws Exception {
        long empresaA = empresa("FOTO-A");
        long empresaB = empresa("FOTO-B");
        long produto = produto(empresaA, "FOTO");
        String tokenA = login(empresaA, "foto-a-" + empresaA + "@t.co", "ADMIN");
        String tokenB = login(empresaB, "foto-b-" + empresaB + "@t.co", "ADMIN");
        Path diretorio = Path.of("uploads", "produtos", "fotos").toAbsolutePath().normalize();
        String prefixoArquivo = "produto_" + produto + "_";
        byte[] png = Base64.getDecoder().decode(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jKucAAAAASUVORK5CYII=");
        try {
            mvc.perform(multipart("/v1/produtos/{id}/foto", produto)
                    .file(new MockMultipartFile("file", "foto.svg", "image/svg+xml", "<svg/>".getBytes()))
                    .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isBadRequest());
            mvc.perform(multipart("/v1/produtos/{id}/foto", produto)
                    .file(new MockMultipartFile("file", "foto.png", "image/png", "não é PNG".getBytes()))
                    .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isBadRequest());
            byte[] oversized = new byte[2 * 1024 * 1024 + 1];
            System.arraycopy(png, 0, oversized, 0, 8);
            mvc.perform(multipart("/v1/produtos/{id}/foto", produto)
                    .file(new MockMultipartFile("file", "foto.png", "image/png", oversized))
                    .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isBadRequest());
            assertThat(contarFotos(diretorio, prefixoArquivo)).isZero();
            assertThat(jdbc.queryForObject("select foto_principal_url from produtos where id=?", String.class, produto)).isNull();

            mvc.perform(multipart("/v1/produtos/{id}/foto", produto)
                    .file(new MockMultipartFile("file", "foto.png", "image/png", png))
                    .header("Authorization", "Bearer " + tokenB))
                    .andExpect(status().isNotFound());
            assertThat(contarFotos(diretorio, prefixoArquivo)).isZero();

            mvc.perform(multipart("/v1/produtos/{id}/foto", produto)
                    .file(new MockMultipartFile("file", "foto.png", "image/png", png))
                    .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isOk());
            Path fotoPng = Path.of(jdbc.queryForObject(
                    "select foto_principal_url from produtos where id=?", String.class, produto));
            assertThat(fotoPng.normalize().startsWith(diretorio)).isTrue();
            assertThat(fotoPng.getFileName().toString()).endsWith(".png");
            assertThat(Files.exists(fotoPng)).isTrue();
            mvc.perform(get("/v1/produtos/{id}/foto", produto)
                    .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isOk())
                    .andExpect(content().contentType("image/png"))
                    .andExpect(content().bytes(png));
            mvc.perform(delete("/v1/produtos/{id}/foto", produto)
                    .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isNoContent());
            assertThat(Files.exists(fotoPng)).isFalse();
            assertThat(contarFotos(diretorio, prefixoArquivo)).isZero();
            assertThat(jdbc.queryForObject("select foto_principal_url from produtos where id=?", String.class, produto)).isNull();
            mvc.perform(get("/v1/produtos/{id}/foto", produto)
                    .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());
        } finally {
            try (var arquivos = Files.list(diretorio)) {
                arquivos.filter(arquivo -> arquivo.getFileName().toString().startsWith(prefixoArquivo))
                        .forEach(arquivo -> {
                            try { Files.deleteIfExists(arquivo); } catch (java.io.IOException erro) { throw new RuntimeException(erro); }
                        });
            }
            mvc.perform(delete("/v1/produtos/{id}", produto)
                    .header("Authorization", "Bearer " + tokenA));
        }
    }

    private long contarFotos(Path diretorio, String prefixoArquivo) throws Exception {
        try (var arquivos = Files.list(diretorio)) {
            return arquivos.filter(arquivo -> arquivo.getFileName().toString().startsWith(prefixoArquivo)).count();
        }
    }

    private long empresa(String suffix) {
        return comAssinaturaAtiva(jdbc, jdbc.queryForObject(
                "insert into empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro) " +
                "values (?, ?, ?, true, now()) returning id",
                Long.class, suffix + "-" + Long.toString(System.nanoTime(), 36),
                "Empresa " + suffix, "Empresa " + suffix));
    }

    private long produto(long empresa, String suffix) {
        return jdbc.queryForObject(
                "insert into produtos (empresa_id, codigo_interno, nome, preco_custo, preco_venda, ativo, data_cadastro, versao) " +
                "values (?, ?, ?, 5, 10, true, now(), 0) returning id",
                Long.class, empresa, "BASE-01-" + suffix + "-" + Long.toString(System.nanoTime(), 36),
                "Produto " + suffix);
    }

    private String login(long empresa, String email, String role) throws Exception {
        var funcao = funcoes.save(TestDataBuilder.umGrupoUsuario()
                .comNome(role).comEmpresaId(empresa).build());
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa)
                .comEmail(email).comSenha(encoder.encode("senha123")) .comGrupo(funcao).build());
        var response = mvc.perform(post("/auth/login")
                .header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
