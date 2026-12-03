package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class CotacaoControllerIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void cotacoesExigemTenantAutenticadoEReferenciasDaMesmaEmpresa() throws Exception {
        long empresaA = empresa("COT-A");
        long empresaB = empresa("COT-B");
        long funcionarioA = funcionario(empresaA, "A");
        long funcionarioB = funcionario(empresaB, "B");
        long produtoA = produto(empresaA, "A");
        long insumoA = produto(empresaA, "INS-A", "INSUMO");
        long produtoB = produto(empresaB, "B");
        long osA = ordemServico(empresaA, "A");
        long osB = ordemServico(empresaB, "B");
        itemOsProduto(osA, produtoA, empresaA, "Peça de O.S. QA A");
        itemOsProduto(osB, produtoB, empresaB, "Peça de O.S. QA B");
        long fornecedorA = fornecedor(empresaA, "Fornecedor A");
        long fornecedorB = fornecedor(empresaB, "Fornecedor B");
        String tokenA = login(empresaA, "cotacao-a-" + empresaA + "@t.co", "ADMIN");
        String tokenB = login(empresaB, "cotacao-b-" + empresaB + "@t.co", "ADMIN");
        String tokenLeitor = login(empresaA, "cotacao-leitor-" + empresaA + "@t.co", "LEITOR");

        mvc.perform(get("/v1/cotacoes").param("empresaId", Long.toString(empresaA))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk());
        mvc.perform(get("/v1/cotacoes").param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/cotacoes/opcoes/empresa").param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/cotacoes/opcoes/funcionarios").param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/cotacoes/opcoes/fornecedores").param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/cotacoes/opcoes-os").param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/cotacoes/opcoes-os").param("empresaId", Long.toString(empresaA)).param("search", "Peça de O.S. QA A")
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].produtoId").value(produtoA))
                .andExpect(jsonPath("$.data[0].ordemServicoId").value(osA))
                .andExpect(jsonPath("$.data[0].numeroOs").value("COT-OS-A-" + empresaA));
        mvc.perform(get("/v1/cotacoes").param("empresaId", Long.toString(empresaA))
                .header("Authorization", "Bearer " + tokenLeitor)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/cotacoes").param("empresaId", Long.toString(empresaA)))
                .andExpect(status().isForbidden());

        var criada = mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, osA, "PECA", "2.50"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.situacao").value("CONFIGURANDO"))
                .andExpect(jsonPath("$.data.itens[0].numeroOs").value("COT-OS-A-" + empresaA))
                .andExpect(jsonPath("$.data.itens[0].quantidade").value(2.50))
                .andReturn();
        var cotacaoA = json.readTree(criada.getResponse().getContentAsString()).path("data");
        long cotacaoAId = cotacaoA.path("id").asLong();
        long itemAId = cotacaoA.path("itens").get(0).path("id").asLong();
        mvc.perform(get("/v1/cotacoes").param("empresaId", Long.toString(empresaA)).param("search", Long.toString(cotacaoAId))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].id", org.hamcrest.Matchers.hasItem((int) cotacaoAId)));
        mvc.perform(get("/v1/cotacoes").param("empresaId", Long.toString(empresaA)).param("search", "sem-resultado")
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenLeitor)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, null, "PECA", "1.00"))))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/cotacoes/{id}", cotacaoAId)
                .header("Authorization", "Bearer " + tokenLeitor)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, null, "PECA", "3.00"))))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/v1/cotacoes/{id}", cotacaoAId).param("empresaId", Long.toString(empresaA))
                .header("Authorization", "Bearer " + tokenLeitor)).andExpect(status().isForbidden());
        mvc.perform(post("/v1/cotacoes/{id}/itens/{itemId}/fornecedores?empresaId={empresaId}", cotacaoAId, itemAId, empresaA)
                .header("Authorization", "Bearer " + tokenLeitor)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("fornecedorIds", List.of(fornecedorA)))))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/v1/cotacoes/{id}/itens/{itemId}/fornecedores/{fornecedorId}?empresaId={empresaId}", cotacaoAId, itemAId, fornecedorA, empresaA)
                .header("Authorization", "Bearer " + tokenLeitor)).andExpect(status().isForbidden());
        long totalAntes = jdbc.queryForObject("SELECT COUNT(*) FROM cotacoes WHERE empresa_id=?", Long.class, empresaA);
        long itensAntes = jdbc.queryForObject("SELECT COUNT(*) FROM itens_cotacao WHERE cotacao_id=?", Long.class, cotacaoAId);

        mvc.perform(get("/v1/cotacoes/{id}", cotacaoAId).param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(put("/v1/cotacoes/{id}", cotacaoAId)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaB, funcionarioB, produtoB, null, "PECA", "3.00"))))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/v1/cotacoes/{id}", cotacaoAId).param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaB, funcionarioB, produtoB, null, "PECA", "1.00"))))
                .andExpect(status().isForbidden());

        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoB, null, "PECA", "1.00"))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, insumoA, null, "PECA", "1.00"))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioB, produtoA, null, "PECA", "1.00"))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, Long.MAX_VALUE, produtoA, null, "PECA", "1.00"))))
                .andExpect(status().isBadRequest());
        Map<String, Object> semDataCriacao = new java.util.LinkedHashMap<>(payload(empresaA, funcionarioA, produtoA, null, "PECA", "1.00"));
        semDataCriacao.remove("dataCriacao");
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(semDataCriacao)))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, osB, "PECA", "1.00"))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, null, "PECA", "0.001"))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, null, "PECA", "0"))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, null, "PECA", "-1"))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/cotacoes")
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, null, "PECA", "10000000000"))))
                .andExpect(status().isUnprocessableEntity());

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cotacoes WHERE empresa_id=?", Long.class, empresaA))
                .isEqualTo(totalAntes);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM itens_cotacao WHERE cotacao_id=?", Long.class, cotacaoAId))
                .isEqualTo(itensAntes);

        mvc.perform(post("/v1/cotacoes/{id}/itens/{itemId}/fornecedores?empresaId={empresaId}", cotacaoAId, itemAId, empresaA)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("fornecedorIds", List.of(fornecedorB)))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/v1/cotacoes/{id}/itens/{itemId}/fornecedores?empresaId={empresaId}", cotacaoAId, itemAId, empresaB)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("fornecedorIds", List.of(fornecedorB)))))
                .andExpect(status().isForbidden());

        mvc.perform(post("/v1/cotacoes/{id}/itens/{itemId}/fornecedores?empresaId={empresaId}", cotacaoAId, itemAId, empresaA)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("fornecedorIds", List.of(fornecedorA)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itens[0].fornecedores[0].id").value(fornecedorA));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cotacao_item_fornecedores WHERE item_cotacao_id=? AND fornecedor_id=?", Integer.class, itemAId, fornecedorA)).isEqualTo(1);

        jdbc.update("UPDATE cotacoes SET situacao='ENVIADA' WHERE id=?", cotacaoAId);
        mvc.perform(put("/v1/cotacoes/{id}", cotacaoAId)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload(empresaA, funcionarioA, produtoA, null, "PECA", "4.00"))))
                .andExpect(status().isConflict());
        mvc.perform(delete("/v1/cotacoes/{id}/itens/{itemId}/fornecedores/{fornecedorId}?empresaId={empresaId}", cotacaoAId, itemAId, fornecedorA, empresaA)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cotacao_item_fornecedores WHERE item_cotacao_id=? AND fornecedor_id=?", Integer.class, itemAId, fornecedorA)).isEqualTo(1);
        mvc.perform(delete("/v1/cotacoes/{id}", cotacaoAId).param("empresaId", Long.toString(empresaA))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cotacoes WHERE id=?", Integer.class, cotacaoAId)).isEqualTo(1);
        jdbc.update("UPDATE cotacoes SET situacao='CONFIGURANDO' WHERE id=?", cotacaoAId);
        mvc.perform(delete("/v1/cotacoes/{id}/itens/{itemId}/fornecedores/{fornecedorId}?empresaId={empresaId}", cotacaoAId, itemAId, fornecedorA, empresaA)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cotacao_item_fornecedores WHERE item_cotacao_id=? AND fornecedor_id=?", Integer.class, itemAId, fornecedorA)).isZero();
        mvc.perform(delete("/v1/cotacoes/{id}", cotacaoAId).param("empresaId", Long.toString(empresaA))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cotacoes WHERE id=?", Integer.class, cotacaoAId)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM itens_cotacao WHERE cotacao_id=?", Integer.class, cotacaoAId)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cotacao_item_fornecedores WHERE item_cotacao_id=?", Integer.class, itemAId)).isZero();
    }

    private Map<String, Object> payload(long empresaId, long funcionarioId, long produtoId, Long ordemServicoId,
            String tipo, String quantidade) {
        Map<String, Object> item = new java.util.LinkedHashMap<>();
        item.put("produtoId", produtoId);
        if (ordemServicoId != null) item.put("ordemServicoId", ordemServicoId);
        item.put("tipo", tipo);
        item.put("descricao", "Peça de teste");
        item.put("quantidade", new BigDecimal(quantidade));
        return Map.of("empresaId", empresaId, "funcionarioId", funcionarioId,
                "dataCriacao", LocalDate.now().toString(), "vincularMarcaModelo", false,
                "itens", List.of(item));
    }

    private long empresa(String suffix) {
        long id = jdbc.queryForObject("""
                INSERT INTO empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro)
                VALUES (?, ?, ?, true, now()) RETURNING id
                """, Long.class, suffix + "-" + Long.toString(System.nanoTime(), 36),
                "Empresa " + suffix, "Empresa " + suffix);
        comAssinaturaAtiva(jdbc, id);
        return id;
    }

    private long funcionario(long empresaId, String suffix) {
        return jdbc.queryForObject("""
                INSERT INTO funcionarios (empresa_id, matricula, nome_completo, data_admissao, status, data_cadastro, versao)
                VALUES (?, ?, ?, current_date, 'ATIVO', now(), 0) RETURNING id
                """, Long.class, empresaId, "MAT-COT-" + suffix + "-" + empresaId,
                "Funcionário " + suffix);
    }

    private long produto(long empresaId, String suffix) {
        return produto(empresaId, suffix, "PECA");
    }

    private long produto(long empresaId, String suffix, String tipo) {
        return jdbc.queryForObject("""
                INSERT INTO produtos (empresa_id, codigo_interno, nome, tipo_produto, preco_custo, preco_venda, ativo, data_cadastro, versao)
                VALUES (?, ?, ?, ?, 1, 2, true, now(), 0) RETURNING id
                """, Long.class, empresaId, "COT-PROD-" + suffix + "-" + empresaId,
                "Produto " + suffix, tipo);
    }

    private long ordemServico(long empresaId, String suffix) {
        return jdbc.queryForObject("""
                INSERT INTO ordens_servico (empresa_id, numero_os, tipo_os, valor_total, data_cadastro)
                VALUES (?, ?, 'ORCAMENTO', 0, now()) RETURNING id
                """, Long.class, empresaId, "COT-OS-" + suffix + "-" + empresaId);
    }

    private long itemOsProduto(long ordemServicoId, long produtoId, long empresaId, String descricao) {
        return jdbc.queryForObject("""
                INSERT INTO itens_os_produtos (ordem_servico_id, produto_id, descricao, quantidade,
                    valor_unitario, valor_total, valor_final, empresa_id)
                VALUES (?, ?, ?, 1, 1, 1, 1, ?) RETURNING id
                """, Long.class, ordemServicoId, produtoId, descricao, empresaId);
    }

    private long fornecedor(long empresaId, String nome) {
        return jdbc.queryForObject("""
                INSERT INTO fornecedores (empresa_id, nome_fantasia, ativo, data_cadastro)
                VALUES (?, ?, true, now()) RETURNING id
                """, Long.class, empresaId, nome);
    }

    private String login(long empresaId, String email, String role) throws Exception {
        var grupo = funcoes.save(com.neritech.saas.TestDataBuilder.umGrupoUsuario()
                .comNome(role).comEmpresaId(empresaId).build());
        usuarios.save(com.neritech.saas.TestDataBuilder.umUsuario().comEmpresaId(empresaId)
                .comEmail(email).comSenha(encoder.encode("senha123")).comGrupo(grupo).build());
        var response = mvc.perform(post("/auth/login")
                .header("X-Tenant-Id", Long.toString(empresaId))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("accessToken").asText();
    }
}
