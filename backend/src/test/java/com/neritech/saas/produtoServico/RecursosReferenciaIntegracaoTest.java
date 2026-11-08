package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import java.math.BigDecimal;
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
class RecursosReferenciaIntegracaoTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder codificador;

    @Test
    void persisteCrudIsolaEmpresaEExigePermissao() throws Exception {
        long empresaA = criarEmpresa("A");
        long empresaB = criarEmpresa("B");
        String administradorA = token(empresaA, "admin", "ADMIN");
        String administradorB = token(empresaB, "admin", "ADMIN");
        String leitorA = token(empresaA, "leitor", "LEITOR");
        long areaA = criarArea(empresaA, "Área A");

        var empresas = mvc.perform(get("/v1/recursos/servicos/empresas")
                .header("Authorization", "Bearer " + administradorA))
            .andExpect(status().isOk()).andReturn();
        var listaEmpresas = json.readTree(empresas.getResponse().getContentAsString());
        assertThat(listaEmpresas).hasSize(1);
        assertThat(listaEmpresas.get(0).get("id").asLong()).isEqualTo(empresaA);

        var criado = mvc.perform(post("/v1/recursos/servicos")
                .header("Authorization", "Bearer " + administradorA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dadosServico(
                        "Revisão de integração", "IT" + empresaA, areaA, "150.00", true))))
            .andExpect(status().isOk()).andReturn();
        long servicoId = json.readTree(criado.getResponse().getContentAsString()).get("id").asLong();

        mvc.perform(get("/v1/recursos/servicos/{id}", servicoId)
                .header("Authorization", "Bearer " + administradorB))
            .andExpect(status().isNotFound());
        mvc.perform(get("/v1/recursos/servicos").header("Authorization", "Bearer " + leitorA))
            .andExpect(status().isForbidden());

        mvc.perform(put("/v1/recursos/servicos/{id}", servicoId)
                .header("Authorization", "Bearer " + administradorA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dadosServico(
                        "Revisão atualizada", "IT" + empresaA, areaA, "175.50", true))))
            .andExpect(status().isOk());

        assertThat(jdbc.queryForObject("select nome from servicos where id=? and empresa_id=?", String.class,
                servicoId, empresaA)).isEqualTo("Revisão atualizada");
        assertThat(jdbc.queryForObject("select preco from precos_servico_empresa where servico_id=? and empresa_id=?",
                BigDecimal.class, servicoId, empresaA)).isEqualByComparingTo("175.50");
        assertThat(jdbc.queryForObject("select count(*) from logs_alteracoes where empresa_id=? and tabela_afetada='servicos'",
                Integer.class, empresaA)).isGreaterThanOrEqualTo(2);

        mvc.perform(delete("/v1/recursos/areas/{id}", areaA)
                .header("Authorization", "Bearer " + administradorA))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.detail").value("Não é possível excluir esta área porque existem registros vinculados a ela."));
        assertThat(jdbc.queryForObject("select count(*) from departamentos_contabio where id=? and empresa_id=?",
                Integer.class, areaA, empresaA)).isEqualTo(1);

        long areaSemVinculos = criarArea(empresaA, "Área sem vínculos");
        mvc.perform(delete("/v1/recursos/areas/{id}", areaSemVinculos)
                .header("Authorization", "Bearer " + administradorA))
            .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select count(*) from departamentos_contabio where id=? and empresa_id=?",
                Integer.class, areaSemVinculos, empresaA)).isZero();

        mvc.perform(delete("/v1/recursos/servicos/{id}", servicoId)
                .header("Authorization", "Bearer " + administradorA))
            .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select count(*) from servicos where id=? and empresa_id=?", Integer.class,
                servicoId, empresaA)).isZero();
    }

    private Map<String,Object> dadosServico(String descricao, String codigo, long areaId, String preco, boolean ativo) {
        return Map.ofEntries(Map.entry("descricao", descricao), Map.entry("codigoTempario", codigo),
                Map.entry("areaId", areaId), Map.entry("unidade", "Hr"),
                Map.entry("tempo", new BigDecimal("1.50")), Map.entry("vidaUtilDias", 30),
                Map.entry("kmManutencao", 5000), Map.entry("nbs", "1.2001.31.10"),
                Map.entry("observacao", "Teste de integração"), Map.entry("preco", new BigDecimal(preco)),
                Map.entry("custoFixo", new BigDecimal("10.00")), Map.entry("comissao", new BigDecimal("5.00")),
                Map.entry("ativo", ativo));
    }

    private long criarEmpresa(String sufixo) {
        return jdbc.queryForObject("insert into empresa (cnpj,nome_fantasia,ativo,data_cadastro) values (?,?,true,now()) returning id",
                Long.class, sufixo + Long.toString(System.nanoTime(), 36), "NERITECH " + sufixo);
    }

    private long criarArea(long empresaId, String nome) {
        return jdbc.queryForObject("""
            insert into departamentos_contabio (empresa_id,codigo,descricao,ativo,ordem,data_cadastro,versao)
            values (?,?,?,true,0,now(),0) returning id
            """, Long.class, "IT-" + empresaId, nome, empresaId);
    }

    private String token(long empresaId, String rotulo, String nomeGrupo) throws Exception {
        String email = rotulo + empresaId + "@integracao.test";
        var grupo = grupos.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresaId)
                .comNome(nomeGrupo).build());
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresaId).comEmail(email)
                .comSenha(codificador.encode("senha123")).comGrupo(grupo).build());
        var resposta = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresaId))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
            .andExpect(status().isOk()).andReturn();
        return json.readTree(resposta.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
