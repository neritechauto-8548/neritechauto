package com.neritech.saas.financeiro;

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

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class PlanoContaImportacaoIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder codificador;

    @Test
    void importaPaisEFilhasComTenantAuditoriaPermissaoEDuplicidadeAtomica() throws Exception {
        long empresaA = criarEmpresa("PC-A");
        long empresaB = criarEmpresa("PC-B");
        String adminA = token(empresaA, "admin", "ADMIN");
        String adminOutroUsuarioA = token(empresaA, "admin-secundario", "ADMIN");
        String adminB = token(empresaB, "admin", "ADMIN");
        String leitorA = token(empresaA, "leitor", "LEITOR");
        String codigoPai = (1000 + Math.floorMod(System.nanoTime(), 9000)) + ".";
        String codigoFilha = codigoPai + "0001";
        Map<String, Object> filha = Map.of("codigo", codigoFilha, "descricao", "Conta filha de teste", "receitaDespesa", "D");
        Map<String, Object> pai = Map.of("codigo", codigoPai, "descricao", "Conta pai de teste", "receitaDespesa", "D");

        var importacao = mvc.perform(post("/v1/financeiro/plano-contas/importar")
                .header("Authorization", "Bearer " + adminA)
                .header("X-Importacao-Arquivo", "C:\\fakepath\\plano.csv")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(List.of(filha, pai))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.importados").value(2))
            .andReturn();
        long execucaoId = json.readTree(importacao.getResponse().getContentAsString()).path("data").path("execucaoId").asLong();
        assertThat(jdbc.queryForObject("select status from importacoes_execucoes where id=?", String.class, execucaoId))
            .isEqualTo("CONCLUIDA");
        assertThat(jdbc.queryForObject("select nome_arquivo from importacoes_execucoes where id=?", String.class, execucaoId))
            .isEqualTo("plano.csv");
        assertThat(jdbc.queryForObject("select quantidade_importada from importacoes_execucoes where id=?", Integer.class, execucaoId))
            .isEqualTo(2);
        mvc.perform(get("/v1/importacoes/execucoes/{id}", execucaoId).header("Authorization", "Bearer " + adminA))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(execucaoId))
            .andExpect(jsonPath("$.data.status").value("CONCLUIDA"));
        mvc.perform(get("/v1/importacoes/execucoes").header("Authorization", "Bearer " + adminA)
                .param("tipo", "PLANO_CONTAS"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(1))
            .andExpect(jsonPath("$.data.registros[0].nomeArquivo").value("plano.csv"));
        mvc.perform(get("/v1/importacoes/execucoes").header("Authorization", "Bearer " + adminOutroUsuarioA))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(get("/v1/importacoes/execucoes/{id}", execucaoId).header("Authorization", "Bearer " + adminOutroUsuarioA))
            .andExpect(status().isNotFound());
        mvc.perform(get("/v1/importacoes/execucoes").header("Authorization", "Bearer " + adminB))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(get("/v1/importacoes/execucoes/{id}", execucaoId).header("Authorization", "Bearer " + adminB))
            .andExpect(status().isNotFound());
        mvc.perform(get("/v1/importacoes/execucoes").header("Authorization", "Bearer " + leitorA))
            .andExpect(status().isForbidden());

        long idPai = jdbc.queryForObject("select id from fin_plano_contas where empresa_id=? and codigo=?", Long.class, empresaA, codigoPai);
        long idFilha = jdbc.queryForObject("select id from fin_plano_contas where empresa_id=? and codigo=?", Long.class, empresaA, codigoFilha);
        assertThat(jdbc.queryForObject("select conta_pai_id from fin_plano_contas where id=?", Long.class, idFilha)).isEqualTo(idPai);
        assertThat(jdbc.queryForObject("select nivel from fin_plano_contas where id=?", Integer.class, idPai)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select nivel from fin_plano_contas where id=?", Integer.class, idFilha)).isEqualTo(2);
        assertThat(jdbc.queryForObject("select tipo_conta from fin_plano_contas where id=?", String.class, idFilha)).isEqualTo("DESPESA");
        assertThat(jdbc.queryForObject("select natureza_saldo from fin_plano_contas where id=?", String.class, idFilha)).isEqualTo("DEVEDORA");
        assertThat(jdbc.queryForObject("select aceita_lancamento from fin_plano_contas where id=?", Boolean.class, idPai)).isFalse();
        assertThat(jdbc.queryForObject("select aceita_lancamento from fin_plano_contas where id=?", Boolean.class, idFilha)).isTrue();
        Long usuarioA = jdbc.queryForObject("select id from usuarios where empresa_id=? and email=?", Long.class,
                empresaA, "admin" + empresaA + "@plano-contas.test");
        assertThat(jdbc.queryForObject("select criado_por from fin_plano_contas where id=?", Long.class, idPai)).isEqualTo(usuarioA);

        Map<String, Object> duplicada = Map.of("codigo", codigoPai, "descricao", "Duplicada", "receitaDespesa", "R");
        mvc.perform(post("/v1/financeiro/plano-contas/importar")
                .header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(List.of(Map.of("codigo", "8123.", "descricao", "Não gravar", "receitaDespesa", "R"), duplicada))))
            .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("""
            select count(*) from importacoes_execucoes
             where empresa_id=? and usuario_id=(select id from usuarios where empresa_id=? and email like 'admin%@plano-contas.test' limit 1)
               and tipo_importacao='PLANO_CONTAS' and status='REJEITADA'
            """, Integer.class, empresaA, empresaA)).isGreaterThan(0);
        mvc.perform(get("/v1/importacoes/execucoes").header("Authorization", "Bearer " + adminA)
                .param("tipo", "PLANO_CONTAS"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.registros[0].status").value("REJEITADA"));
        mvc.perform(get("/v1/importacoes/execucoes").header("Authorization", "Bearer " + adminA)
                .param("desde", "2099-01-01").param("ate", "2099-01-02"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(get("/v1/importacoes/execucoes").header("Authorization", "Bearer " + adminA)
                .param("desde", "2026-12-02").param("ate", "2026-12-01"))
            .andExpect(status().isUnprocessableEntity());

        Map<String, Object> linhaDuplicada = Map.of("codigo", codigoPai + "0002", "descricao", "Duplicada no arquivo", "receitaDespesa", "D");
        mvc.perform(post("/v1/financeiro/plano-contas/importar")
                .header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(List.of(linhaDuplicada, linhaDuplicada))))
            .andExpect(status().isBadRequest());

        String paiAusente = String.format("%04d.", (Integer.parseInt(codigoPai.substring(0, 4)) + 1) % 10_000);
        Map<String, Object> semPai = Map.of("codigo", paiAusente + "0001", "descricao", "Sem conta pai", "receitaDespesa", "D");
        mvc.perform(post("/v1/financeiro/plano-contas/importar")
                .header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(List.of(semPai))))
            .andExpect(status().isBadRequest());

        Map<String, Object> naturezaIncompativel = Map.of("codigo", codigoPai + "0002", "descricao", "Natureza incompatível", "receitaDespesa", "R");
        mvc.perform(post("/v1/financeiro/plano-contas/importar")
                .header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(List.of(naturezaIncompativel))))
            .andExpect(status().isBadRequest());

        assertThat(jdbc.queryForObject("select count(*) from fin_plano_contas where empresa_id=?", Long.class, empresaA)).isEqualTo(2L);

        mvc.perform(post("/v1/financeiro/plano-contas/importar")
                .header("Authorization", "Bearer " + leitorA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(List.of(pai))))
            .andExpect(status().isForbidden());
        mvc.perform(get("/v1/financeiro/plano-contas?page=0&size=100")
                .header("Authorization", "Bearer " + adminB))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
    }

    private long criarEmpresa(String sufixo) {
        long id = jdbc.queryForObject("insert into empresa (cnpj,nome_fantasia,ativo,data_cadastro) values (?,?,true,now()) returning id",
                Long.class, sufixo + Long.toString(System.nanoTime(), 36), "NERITECH " + sufixo);
        jdbc.update("""
            insert into assinaturas_empresas (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status)
            select ?, id, current_date, current_date+30, 0, 'ATIVO' from planos_assinatura where nivel=3 and ativo limit 1
            """, id);
        return id;
    }

    private String token(long empresaId, String rotulo, String nomeGrupo) throws Exception {
        String email = rotulo + empresaId + "@plano-contas.test";
        var grupo = grupos.findAllByEmpresaId(empresaId).stream()
            .filter(candidato -> candidato.getDescricao().equalsIgnoreCase(nomeGrupo))
            .findFirst()
            .orElseGet(() -> grupos.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresaId).comNome(nomeGrupo).build()));
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresaId).comEmail(email)
                .comSenha(codificador.encode("senha123")).comGrupo(grupo).build());
        var resposta = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresaId))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
            .andExpect(status().isOk()).andReturn();
        return json.readTree(resposta.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
