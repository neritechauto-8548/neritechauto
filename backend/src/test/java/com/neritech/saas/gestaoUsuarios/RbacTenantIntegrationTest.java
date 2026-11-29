package com.neritech.saas.gestaoUsuarios;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.CatalogoPermissoesGrupo;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import java.util.Map;
import java.util.Set;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class RbacTenantIntegrationTest extends AbstractIntegrationTest {
    private static final String GRUPOS = "/v1/grupos-usuarios";
    private static final Long PERMISSAO_LEITURA = CatalogoPermissoesGrupo.PERMISSOES.stream()
            .filter(p -> p.valor().equals("perm_usuario_visualizar_usuarios"))
            .findFirst().orElseThrow().id();

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void protegeMatrizContraEscaladaTenantConflitoEUsoDeTokenRevogado() throws Exception {
        long a = empresa("A");
        long b = empresa("B");
        GrupoUsuario adminRole = role(a, GrupoUsuario.ADMINISTRADOR_GERAL);
        String adminA = userToken(a, "admin" + a + "@t.co", adminRole);
        String adminB = userToken(b, "admin" + b + "@t.co", role(b, GrupoUsuario.ADMINISTRADOR_GERAL));
        GrupoUsuario grupoLimitado = role(a, "Acesso limitado");
        String limitado = userToken(a, "limitado" + a + "@t.co", grupoLimitado);

        var created = mvc.perform(post(GRUPOS).header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoGrupo("Aprovador", null)))
                .andExpect(status().isCreated()).andReturn();
        var body = json.readTree(created.getResponse().getContentAsString()).path("data");
        long id = body.path("id").asLong();
        int versao = body.path("versao").asInt();

        mvc.perform(get(GRUPOS).header("Authorization", "Bearer " + limitado)).andExpect(status().isForbidden());
        mvc.perform(get(GRUPOS + "/{id}", id).header("Authorization", "Bearer " + adminB)).andExpect(status().isNotFound());
        mvc.perform(post(GRUPOS).header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoGrupo(" aprovador ", null)))
                .andExpect(status().isConflict());

        mvc.perform(put(GRUPOS + "/{id}", id).header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoGrupo("Aprovador Sênior", versao)))
                .andExpect(status().isOk());
        mvc.perform(put(GRUPOS + "/{id}", id).header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoGrupo("Desatualizado", versao)))
                .andExpect(status().isConflict());
        mvc.perform(delete(GRUPOS + "/{id}", adminRole.getId()).header("Authorization", "Bearer " + adminA))
                .andExpect(status().isConflict());

        var secondAdmin = TestDataBuilder.umUsuario().comEmpresaId(a).comEmail("segundo" + a + "@t.co")
                .comSenha(encoder.encode("senha123")) .comGrupo(adminRole).build();
        usuarios.save(secondAdmin);
        String oldToken = login(a, secondAdmin.getEmail());
        mvc.perform(get(GRUPOS).header("Authorization", "Bearer " + oldToken)).andExpect(status().isOk());
        var dadosAtuais = mvc.perform(get("/usuarios/{id}", secondAdmin.getId())
                        .header("Authorization", "Bearer " + adminA))
                .andExpect(status().isOk()).andReturn();
        int versaoAtual = json.readTree(dadosAtuais.getResponse().getContentAsString()).path("data").path("versao").asInt();
        mvc.perform(put("/usuarios/{id}", secondAdmin.getId())
                .header("Authorization", "Bearer " + adminA).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("nomeCompleto", secondAdmin.getNomeCompleto(),
                        "email", secondAdmin.getEmail(), "ativo", true, "grupoId", grupoLimitado.getId(),
                        "versao", versaoAtual))))
                .andExpect(status().isOk());
        mvc.perform(get("/usuarios/me").header("Authorization", "Bearer " + oldToken)).andExpect(status().isForbidden());
        String novoToken = login(a, secondAdmin.getEmail());
        mvc.perform(get(GRUPOS).header("Authorization", "Bearer " + novoToken)).andExpect(status().isForbidden());
    }

    private String pedidoGrupo(String nome, Integer versao) throws Exception {
        return json.writeValueAsString(new GrupoUsuarioRequest(
                nome, null, true, Set.of(PERMISSAO_LEITURA), versao));
    }

    private GrupoUsuario role(long empresa, String nome) {
        return funcoes.save(GrupoUsuario.builder().empresaId(empresa).descricao(nome).ativo(true)
                .sistema(GrupoUsuario.nomeAdministrativo(nome)).build());
    }
    private String userToken(long empresa, String email, GrupoUsuario role) throws Exception {
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email).comSenha(encoder.encode("senha123")) .comGrupo(role).build());
        return login(empresa, email);
    }
    private String login(long empresa, String email) throws Exception {
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("email",email,"senha","senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
    private long empresa(String suffix) {
        long id = jdbc.queryForObject("insert into empresa (cnpj,nome_fantasia,ativo,data_cadastro) values (?,?,true,now()) returning id",
                Long.class, suffix + Long.toString(System.nanoTime(),36), "Empresa " + suffix);
        jdbc.update("""
                insert into assinaturas_empresas
                    (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status, subscription_ends_at)
                select ?, id, CURRENT_DATE, CURRENT_DATE + 30, 0, 'ATIVO', now() + interval '30 days'
                from planos_assinatura where nivel=3 and ativo
                """, id);
        return id;
    }
}
