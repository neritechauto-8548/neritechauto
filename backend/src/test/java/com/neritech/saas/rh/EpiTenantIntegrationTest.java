package com.neritech.saas.rh;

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
import java.time.LocalDate;
import java.util.Map;
import java.util.List;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class EpiTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void catalogoEntregasEIsolamentoEntreEmpresas() throws Exception {
        long a = empresa("A"), b = empresa("B");
        long funcionarioA = funcionario(a, "A"), funcionarioB = funcionario(b, "B");
        String tokenA = login(a, "epi" + a + "@t.co", "ADMIN");
        String tokenB = login(b, "epi" + b + "@t.co", "ADMIN");
        String viewerA = login(a, "viewepi" + a + "@t.co", "LEITOR");
        String body = json.writeValueAsString(Map.of("nome", "Luva anticorte", "numeroCa", "CA-123",
                "categoria", "Proteção das mãos", "fabricante", "Fornecedor de teste"));
        var created = mvc.perform(post("/v1/rh/epis")
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn();
        long epiId = json.readTree(created.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(epiId).isPositive();
        mvc.perform(post("/v1/rh/epis").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isConflict());
        mvc.perform(get("/v1/rh/epis").header("Authorization", "Bearer " + tokenA)
                .param("q", "ca-123").param("page", "0").param("size", "20")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));
        mvc.perform(get("/v1/rh/epis").header("Authorization", "Bearer " + tokenA)
                .param("q", "%")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/v1/rh/epis").header("Authorization", "Bearer " + tokenA)
                .param("page", "2147483647").param("size", "20")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content").isEmpty());
        mvc.perform(get("/v1/rh/epis").header("Authorization", "Bearer " + tokenB)
                .param("page", "0").param("size", "20")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/v1/rh/epis/{id}", epiId)
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isNotFound());
        mvc.perform(get("/v1/rh/epis").header("Authorization", "Bearer " + viewerA))
                .andExpect(status().isForbidden());

        String edicao = json.writeValueAsString(Map.of(
                "nome", "Luva anticorte revisada", "numeroCa", "CA-123", "versao", 0));
        mvc.perform(put("/v1/rh/epis/{id}", epiId).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(edicao)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.versao").value(1));
        mvc.perform(put("/v1/rh/epis/{id}", epiId).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(edicao)).andExpect(status().isConflict());

        LocalDate dataEntrega = LocalDate.now().minusDays(1);
        String entrega = json.writeValueAsString(Map.of("epiId", epiId,
                "dataEntrega", dataEntrega, "dataValidade", dataEntrega.plusYears(1)));
        mvc.perform(post("/v1/rh/funcionarios/{id}/epis", funcionarioB)
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content(entrega)).andExpect(status().isNotFound());
        mvc.perform(post("/v1/rh/funcionarios/{id}/epis", funcionarioA)
                .header("Authorization", "Bearer " + tokenB).contentType(MediaType.APPLICATION_JSON)
                .content(entrega)).andExpect(status().isNotFound());
        mvc.perform(post("/v1/rh/funcionarios/{id}/epis", funcionarioA)
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content(entrega)).andExpect(status().isCreated());

        mvc.perform(delete("/v1/rh/epis/{id}", epiId)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNoContent());
        mvc.perform(get("/v1/rh/epis").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(post("/v1/rh/funcionarios/{id}/epis", funcionarioA)
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content(entrega)).andExpect(status().isConflict());
        mvc.perform(get("/v1/rh/funcionarios/{id}/epis", funcionarioA)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].epiId").value(epiId))
                .andExpect(jsonPath("$.data[0].epiNome").value("Luva anticorte revisada"));
        mvc.perform(get("/v1/rh/funcionarios/{id}/epis", funcionarioA)
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select count(*) from rh_epi_entregas where empresa_id=? and epi_id=?", Integer.class, a, epiId))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from logs_alteracoes where empresa_id=? and contexto_operacao='ADM-004-EPI'", Integer.class, a))
                .isEqualTo(4);
    }

    @Test
    void movimentaQuantidadesMantendoHistoricoEIsolamento() throws Exception {
        long a = empresa("A"), b = empresa("B");
        long funcionarioA = funcionario(a, "A"), funcionarioB = funcionario(b, "B");
        String tokenA = login(a, "movepi" + a + "@t.co", "ADMIN");
        String tokenB = login(b, "movepi" + b + "@t.co", "ADMIN");
        long epi = jdbc.queryForObject("insert into rh_epis (empresa_id,nome) values (?,?) returning id",
                Long.class, a, "QA EPI movimentos");
        String base = "/v1/rh/funcionarios/" + funcionarioA + "/epis";
        LocalDate hoje = LocalDate.now();
        var item = Map.of("epiId", epi, "dataEntrega", hoje, "quantidade", 3, "chaveRegistro", UUID.randomUUID());
        var invalido = Map.of("epiId", epi, "dataEntrega", hoje.plusDays(1));
        mvc.perform(post(base + "/lote").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("itens", List.of(item, invalido)))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(get(base).header("Authorization", "Bearer " + tokenA))
                .andExpect(jsonPath("$.data").isEmpty());
        mvc.perform(post(base).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("epiId", epi, "dataEntrega", hoje, "quantidade", 0))))
                .andExpect(status().isUnprocessableEntity());
        String lote = json.writeValueAsString(Map.of("itens", List.of(item)));
        var criada = mvc.perform(post(base + "/lote").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(lote))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data[0].quantidadePendente").value(3))
                .andReturn();
        long entrega = json.readTree(criada.getResponse().getContentAsString()).path("data").get(0).path("id").asLong();
        mvc.perform(post(base + "/lote").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(lote))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data[0].id").value(entrega));
        String movimentos = base + "/" + entrega + "/movimentos";
        mvc.perform(get("/v1/rh/funcionarios/" + funcionarioB + "/epis/" + entrega + "/movimentos")
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isNotFound());
        mvc.perform(post(movimentos).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(movimento("DEVOLUCAO", 4)))
                .andExpect(status().isConflict());

        jdbc.update("update funcionarios set status='INATIVO' where id=?", funcionarioA);
        mvc.perform(post(base).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("epiId", epi, "dataEntrega", hoje))))
                .andExpect(status().isConflict());
        String devolucao = movimento("DEVOLUCAO", 2);
        var devolvida = mvc.perform(post(movimentos).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(devolucao))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.registradoPor").isNumber()).andReturn();
        long movimento = json.readTree(devolvida.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(post(movimentos).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(devolucao))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.id").value(movimento));
        mvc.perform(get(base).header("Authorization", "Bearer " + tokenA))
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].quantidadePendente").value(1));

        String estorno = json.writeValueAsString(Map.of("tipo", "ESTORNO", "quantidade", 2, "motivo",
                "Correção QA", "chaveRegistro", UUID.randomUUID(), "movimentoEstornadoId", movimento));
        mvc.perform(post(movimentos).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(estorno)).andExpect(status().isCreated());
        mvc.perform(get(base).header("Authorization", "Bearer " + tokenA))
                .andExpect(jsonPath("$.data[0].quantidadePendente").value(3));
        for (String tipo : List.of("PERDA", "DESCARTE")) {
            var baixa = mvc.perform(post(movimentos).header("Authorization", "Bearer " + tokenA)
                    .contentType(MediaType.APPLICATION_JSON).content(movimento(tipo, 1)))
                    .andExpect(status().isCreated()).andReturn();
            long baixaId = json.readTree(baixa.getResponse().getContentAsString()).path("data").path("id").asLong();
            mvc.perform(get(base).header("Authorization", "Bearer " + tokenA))
                    .andExpect(jsonPath("$.data[0].quantidadePendente").value(2));
            String desfazerBaixa = json.writeValueAsString(Map.of("tipo", "ESTORNO", "quantidade", 1, "motivo",
                    "Revisão QA", "chaveRegistro", UUID.randomUUID(), "movimentoEstornadoId", baixaId));
            mvc.perform(post(movimentos).header("Authorization", "Bearer " + tokenA)
                    .contentType(MediaType.APPLICATION_JSON).content(desfazerBaixa)).andExpect(status().isCreated());
        }
        mvc.perform(post(movimentos).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(movimento("CANCELAMENTO", 3)))
                .andExpect(status().isCreated());
        mvc.perform(get(base).header("Authorization", "Bearer " + tokenA))
                .andExpect(jsonPath("$.data[0].quantidadePendente").value(0));
        mvc.perform(get(movimentos).header("Authorization", "Bearer " + tokenA))
                .andExpect(jsonPath("$.data.length()").value(7));
    }

    private String movimento(String tipo, int quantidade) throws Exception {
        return json.writeValueAsString(Map.of("tipo", tipo, "quantidade", quantidade,
                "motivo", "Movimento QA", "chaveRegistro", UUID.randomUUID()));
    }

    private long empresa(String suffix) {
        long id = jdbc.queryForObject("insert into empresa (cnpj,nome_fantasia,ativo,data_cadastro) values (?,?,true,now()) returning id",
                Long.class, suffix + Long.toString(System.nanoTime(),36), "EPI " + suffix);
        jdbc.update("""
                insert into assinaturas_empresas
                    (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status, subscription_ends_at)
                select ?, id, CURRENT_DATE, CURRENT_DATE + 30, 0, 'ATIVO', now() + interval '30 days'
                from planos_assinatura where nivel=3 and ativo
                """, id);
        return id;
    }
    private long funcionario(long empresa, String suffix) {
        return jdbc.queryForObject(
                "insert into funcionarios (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao) values (?,?,?,current_date,'ATIVO',now(),0) returning id",
                Long.class, empresa, "EPI" + suffix + empresa, "Funcionário " + suffix);
    }
    private String login(long empresa, String email, String role) throws Exception {
        var funcao = funcoes.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresa).comNome(role).build());
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email).comSenha(encoder.encode("senha123")) .comGrupo(funcao).build());
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email",email,"senha","senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
