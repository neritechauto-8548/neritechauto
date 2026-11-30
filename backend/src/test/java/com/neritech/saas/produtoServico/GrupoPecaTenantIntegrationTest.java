package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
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
class GrupoPecaTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test void cadastroConsultaEdicaoExclusaoEIsolamentoPorEmpresa() throws Exception {
        long empresaA=empresa("GRUPO-A"), empresaB=empresa("GRUPO-B");
        String tokenA=login(empresaA,"grupo-a-"+empresaA+"@t.co");
        String tokenB=login(empresaB,"grupo-b-"+empresaB+"@t.co");
        long area=jdbc.queryForObject("insert into departamentos_contabio(empresa_id,codigo,descricao,ativo,ordem,versao,data_cadastro) values(?,?,'Freios',true,0,0,now()) returning id",
                Long.class,empresaA,"GRUPO-"+empresaA);
        String corpo=json.writeValueAsString(Map.of("descricao","Freios dianteiros","areaId",area,"ativo",true,
                "subgrupos",java.util.List.of(Map.of("descricao","Discos"),Map.of("descricao","Pastilhas"))));
        var criado=mvc.perform(post("/v1/grupos-pecas").header("Authorization","Bearer "+tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.descricao").value("Freios dianteiros"))
                .andExpect(jsonPath("$.data.area").value("Freios")).andExpect(jsonPath("$.data.subgrupos.length()").value(2))
                .andReturn();
        long id=json.readTree(criado.getResponse().getContentAsString()).path("data").path("id").asLong();

        mvc.perform(get("/v1/grupos-pecas").header("Authorization","Bearer "+tokenA).param("busca","Discos"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].id").value(id));
        mvc.perform(get("/v1/grupos-pecas").header("Authorization","Bearer "+tokenB))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(0));

        String alteracao=json.writeValueAsString(Map.of("descricao","Freios revisados","areaId",area,"ativo",false,
                "versao",0,"subgrupos",java.util.List.of(Map.of("descricao","Pastilhas premium"))));
        mvc.perform(put("/v1/grupos-pecas/{id}",id).header("Authorization","Bearer "+tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(alteracao))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.descricao").value("Freios revisados"))
                .andExpect(jsonPath("$.data.ativo").value(false)).andExpect(jsonPath("$.data.subgrupos.length()").value(1));
        mvc.perform(get("/v1/grupos-pecas").header("Authorization","Bearer "+tokenA).param("ativo","false"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].id").value(id));

        mvc.perform(delete("/v1/grupos-pecas/{id}",id).header("Authorization","Bearer "+tokenB))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select count(*) from grupos_pecas where id=? and empresa_id=?",Integer.class,id,empresaA)).isEqualTo(1);
        mvc.perform(delete("/v1/grupos-pecas/{id}",id).header("Authorization","Bearer "+tokenA))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from subgrupos_pecas where grupo_id=? and empresa_id=?",Integer.class,id,empresaA)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from logs_alteracoes where tabela_afetada='grupos_pecas' and registro_id=? and empresa_id=?",Integer.class,id,empresaA)).isEqualTo(3);
    }

    private long empresa(String sufixo) {
        return comAssinaturaAtiva(jdbc, jdbc.queryForObject("insert into empresa(cnpj,nome_fantasia,razao_social,ativo,data_cadastro) values(?,?,?,true,now()) returning id",
                Long.class,sufixo+"-"+Long.toString(System.nanoTime(),36),"Empresa "+sufixo,"Empresa "+sufixo));
    }
    private String login(long empresa,String email) throws Exception {
        var grupo=funcoes.save(TestDataBuilder.umGrupoUsuario().comNome("ADMIN").comEmpresaId(empresa).build());
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email).comSenha(encoder.encode("senha123")).comGrupo(grupo).build());
        var resposta=mvc.perform(post("/auth/login").header("X-Tenant-Id",Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("email",email,"senha","senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(resposta.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
