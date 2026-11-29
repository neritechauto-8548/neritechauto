package com.neritech.saas.gestaoUsuarios.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioRequest;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.service.GrupoUsuarioService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class UsuarioFuncaoTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired GrupoUsuarioService servicoGrupos;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    private final List<Long> usuariosCriados = new ArrayList<>();
    private final List<RegistroHistorico> registrosHistoricos = new ArrayList<>();

    private record RegistroHistorico(String tabela, Long id) {}

    @Test
    void grupoDeOutraEmpresaNaoPodeSerConsultadoNemVinculado() throws Exception {
        long a = empresa("A");
        long b = empresa("B");
        GrupoUsuario adminA = grupo(a, GrupoUsuario.ADMINISTRADOR_GERAL);
        GrupoUsuario leitorA = grupo(a, "Leitor");
        GrupoUsuario adminB = grupo(b, GrupoUsuario.ADMINISTRADOR_GERAL);
        Usuario alvo = usuario(a, "alvo" + a + "@t.co", leitorA);
        Usuario outro = usuario(b, "outro" + b + "@t.co", adminB);
        String tokenA = login(usuario(a, "admin" + a + "@t.co", adminA));

        mvc.perform(get("/v1/grupos-usuarios/{id}", adminB.getId()).header("Authorization", tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/usuarios/{id}", outro.getId()).header("Authorization", tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/usuarios/{id}/historico", outro.getId()).header("Authorization", tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/usuarios/{id}", outro.getId()).header("Authorization", tokenA))
                .andExpect(status().isNotFound());
        alterar(tokenA, outro, "Outro nome", leitorA.getId()).andExpect(status().isNotFound());
        mvc.perform(get("/usuarios/pagina").header("Authorization", tokenA).param("q", outro.getEmail()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/usuarios/pagina").header("Authorization", tokenA).param("q", alvo.getNomeCompleto())
                        .param("size", "20").param("sort", "email,asc").param("ativo", "true"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content[*].id").value(org.hamcrest.Matchers.hasItem(alvo.getId().intValue())));

        String novoEmail = "novo" + a + "@t.co";
        criar(tokenA, novoEmail, adminB.getId()).andExpect(status().isNotFound());
        assertThat(usuarios.findByEmailIgnoreCaseAndEmpresaId(novoEmail, a)).isEmpty();

        alterar(tokenA, alvo, "Nome indevido", adminB.getId()).andExpect(status().isNotFound());
        verificarVinculo(alvo, alvo.getNomeCompleto(), leitorA.getId());

        mvc.perform(put("/usuarios/{id}", alvo.getId()).header("Authorization", tokenA)
                .header("X-Tenant-Id", Long.toString(b)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(pedido(alvo.getEmail(), "Outro nome", leitorA.getId(), alvo.getVersao()))))
                .andExpect(status().isForbidden());

        alterar(tokenA, alvo, "Nome correto", leitorA.getId()).andExpect(status().isOk());
        verificarVinculo(alvo, "Nome correto", leitorA.getId());
        registrarCriado(criar(tokenA, novoEmail, leitorA.getId()), a, leitorA.getId());
        criar(tokenA, novoEmail.toUpperCase(java.util.Locale.ROOT), leitorA.getId()).andExpect(status().isConflict());
    }

    @Test
    void duasInativacoesSimultaneasMantemUmAdministrador() throws Exception {
        long empresa = empresa("C");
        GrupoUsuario grupo = grupo(empresa, GrupoUsuario.ADMINISTRADOR_GERAL);
        Usuario a = usuario(empresa, "admina" + empresa + "@t.co", grupo);
        Usuario b = usuario(empresa, "adminb" + empresa + "@t.co", grupo);
        String tokenA = login(a);
        String tokenB = login(b);
        var inicio = new java.util.concurrent.CountDownLatch(1);
        try (var executor = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor()) {
            var requisicoes = List.of(a, b).stream().map(administrador -> executor.submit(() -> {
                inicio.await();
                return mvc.perform(patch("/usuarios/{id}/situacao", administrador.getId())
                                .header("Authorization", administrador.getId().equals(a.getId()) ? tokenA : tokenB)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"ativo\":false}"))
                        .andReturn().getResponse().getStatus();
            })).toList();
            inicio.countDown();
            assertThat(List.of(requisicoes.get(0).get(15, java.util.concurrent.TimeUnit.SECONDS),
                    requisicoes.get(1).get(15, java.util.concurrent.TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
        }
        assertThat(usuarios.countActiveAdmins(empresa)).isEqualTo(1);
    }

    @Test
    void excluirPreservaRegistroEAuditoriaERemoveDaListagem() throws Exception {
        long empresa = empresa("E");
        Usuario admin = usuario(empresa, "admin" + empresa + "@t.co", grupo(empresa, GrupoUsuario.ADMINISTRADOR_GERAL));
        Usuario alvo = usuario(empresa, "alvo" + empresa + "@t.co", grupo(empresa, "Leitor"));
        String token = login(admin);

        Long ordem = criarRegistroHistorico("ordens_servico", """
                insert into ordens_servico (empresa_id, numero_os, tipo_os, valor_total, criado_por)
                values (?, 'QA-OS', 'MANUTENCAO', 80, ?) returning id
                """, empresa, alvo.getId());
        criarRegistroHistorico("ordens_servico", """
                insert into ordens_servico (empresa_id, numero_os, tipo_os, valor_total, criado_por)
                values (?, 'QA-VENDA', 'VENDA_PRODUTO', 120, ?) returning id
                """, empresa, alvo.getId());
        criarRegistroHistorico("orcamentos", """
                insert into orcamentos (ordem_servico_id, numero_orcamento, valor_total, criado_por)
                values (?, 'QA-ORCAMENTO', 80, ?) returning id
                """, ordem, alvo.getId());
        Long fornecedor = criarRegistroHistorico("fornecedores", """
                insert into fornecedores (empresa_id, tipo_pessoa, nome_fantasia, cnpj, ativo, data_cadastro)
                values (?, 'JURIDICA', 'Fornecedor QA Usuários', ?, true, now()) returning id
                """, empresa, String.format(java.util.Locale.ROOT, "%014d", empresa));
        criarRegistroHistorico("pedidos_fornecedor", """
                insert into pedidos_fornecedor (empresa_id, fornecedor_id, numero_pedido, responsavel, status, criado_por)
                values (?, ?, 2711, 'Comprador QA', 'RECEBIDO', ?) returning id
                """, empresa, fornecedor, alvo.getId());
        criarRegistroHistorico("fin_fluxo_caixa", """
                insert into fin_fluxo_caixa (empresa_id, categoria, descricao, valor, data_movimentacao, usuario_responsavel)
                values (?, 'QA', 'Movimento QA Usuários', 120, current_date, ?) returning id
                """, empresa, alvo.getId());
        List<String> historicosAntes = lerRegistrosHistoricos();

        mvc.perform(delete("/usuarios/{id}", alvo.getId()).header("Authorization", token))
                .andExpect(status().isNoContent());
        assertThat(lerRegistrosHistoricos()).containsExactlyElementsOf(historicosAntes);
        assertThat(usuarios.findByIdAndEmpresaId(alvo.getId(), empresa).orElseThrow().getDataExclusao()).isNotNull();
        mvc.perform(get("/usuarios/{id}", alvo.getId()).header("Authorization", token)).andExpect(status().isNotFound());
        mvc.perform(get("/usuarios/pagina").header("Authorization", token).param("q", alvo.getEmail()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/usuarios/{id}/historico", alvo.getId()).header("Authorization", token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content[0].operacao").value("DELETE"));
    }

    private Long criarRegistroHistorico(String tabela, String comando, Object... parametros) {
        Long id = jdbc.queryForObject(comando, Long.class, parametros);
        registrosHistoricos.add(new RegistroHistorico(tabela, id));
        return id;
    }

    private List<String> lerRegistrosHistoricos() {
        return registrosHistoricos.stream().map(registro -> jdbc.queryForObject(
                "select to_jsonb(r)::text from " + registro.tabela() + " r where id = ?", String.class, registro.id()))
                .toList();
    }

    @Test
    void conflitoDeCadastroEDeEdicaoPreservamIdentidadeERegistro() throws Exception {
        long empresa = empresa("V");
        Usuario admin = usuario(empresa, "admin" + empresa + "@t.co", grupo(empresa, GrupoUsuario.ADMINISTRADOR_GERAL));
        GrupoUsuario leitor = grupo(empresa, "Leitor");
        Usuario alvo = usuario(empresa, "alvo" + empresa + "@t.co", leitor);
        String token = login(admin);

        alterar(token, alvo, "Edição original", leitor.getId()).andExpect(status().isOk());
        alterar(token, alvo, "Edição com versão antiga", leitor.getId()).andExpect(status().isConflict());
        verificarVinculo(alvo, "Edição original", leitor.getId());

        String email = "concorrente" + empresa + "@t.co";
        var inicio = new java.util.concurrent.CountDownLatch(1);
        try (var executor = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor()) {
            var requisicoes = List.of(email, email.toUpperCase(java.util.Locale.ROOT)).stream()
                    .map(endereco -> executor.submit(() -> {
                        inicio.await();
                        return criar(token, endereco, leitor.getId()).andReturn().getResponse().getStatus();
                    })).toList();
            inicio.countDown();
            assertThat(List.of(requisicoes.get(0).get(15, java.util.concurrent.TimeUnit.SECONDS),
                    requisicoes.get(1).get(15, java.util.concurrent.TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
        }
        Usuario salvo = usuarios.findByEmailIgnoreCase(email).orElseThrow();
        usuariosCriados.add(salvo.getId());
        assertThat(salvo.getEmail()).isEqualTo(email);
    }

    @Test
    void paginaEhEstavelEValidaCamposObrigatorios() throws Exception {
        long empresa = empresa("P");
        Usuario admin = usuario(empresa, "admin" + empresa + "@t.co", grupo(empresa, GrupoUsuario.ADMINISTRADOR_GERAL));
        GrupoUsuario leitor = grupo(empresa, "Leitor");
        String token = login(admin);
        usuariosCriados.addAll(jdbc.queryForList("""
                insert into usuarios (empresa_id, grupo_id, nome_completo, email, login, senha, ativo, bloqueado)
                select ?, ?, 'Paginação QA', concat('pag',n,'-p',?,'@t.co'), concat('pagina-', n), ?, true, false
                from generate_series(1, 21) n returning id
                """, Long.class, empresa, leitor.getId(), empresa, admin.getSenha()));
        mvc.perform(get("/usuarios/pagina").header("Authorization", token)
                        .param("q", "Paginação QA").param("page", "1").param("size", "20").param("sort", "nomeCompleto,asc"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(21))
                .andExpect(jsonPath("$.data.content.length()").value(1))
                .andExpect(jsonPath("$.data.content[0].login").value("pagina-21"));
        mvc.perform(post("/usuarios").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.errors.email").exists());
    }

    @Test
    void inativacaoRevogaSessoesEProtegeUltimoAdministrador() throws Exception {
        long empresa = empresa("R");
        Usuario admin = usuario(empresa, "admin" + empresa + "@t.co", grupo(empresa, GrupoUsuario.ADMINISTRADOR_GERAL));
        Usuario alvo = usuario(empresa, "alvo" + empresa + "@t.co", grupo(empresa, "Leitor"));
        String tokenAdmin = login(admin);
        String tokenAlvo = login(alvo);

        mvc.perform(delete("/usuarios/{id}", alvo.getId()).header("Authorization", tokenAdmin))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from sessoes_usuario where usuario_id=? and ativo",
                Integer.class, alvo.getId())).isZero();
        mvc.perform(get("/usuarios/me").header("Authorization", tokenAlvo)).andExpect(status().isForbidden());
        mvc.perform(delete("/usuarios/{id}", admin.getId()).header("Authorization", tokenAdmin))
                .andExpect(status().isConflict());
    }

    @Test
    void gestorNaoConcedeAdministracaoNemAlteraUsuariosAcimaDeSuasPermissoes() throws Exception {
        long empresa = empresa("D");
        GrupoUsuario admin = grupo(empresa, GrupoUsuario.ADMINISTRADOR_GERAL);
        GrupoUsuario leitor = grupo(empresa, "Leitor");
        GrupoUsuario gestor = grupo(empresa, "Gestor de usuários");
        GrupoUsuario financeiro = grupo(empresa, "Financeiro");
        jdbc.update("""
                update grupos_usuarios set perm_usuario_adicionar_usuarios='S',
                perm_usuario_editar_usuarios='S', perm_usuario_excluir_usuarios='S' where id=?
                """, gestor.getId());
        jdbc.update("update grupos_usuarios set perm_nota_fiscal_visualizar_nota_fiscal='S' where id=?", financeiro.getId());
        String tokenGestor = login(usuario(empresa, "gestor" + empresa + "@t.co", gestor));
        String tokenAdmin = login(usuario(empresa, "admin" + empresa + "@t.co", admin));
        Usuario leitorAlvo = usuario(empresa, "leitor" + empresa + "@t.co", leitor);
        Usuario adminAlvo = usuario(empresa, "adminAlvo" + empresa + "@t.co", admin);
        Usuario financeiroAlvo = usuario(empresa, "financeiro" + empresa + "@t.co", financeiro);
        String email = "novo" + empresa + "@t.co";

        var opcoes = mvc.perform(get("/usuarios/opcoes-cadastro").header("Authorization", tokenGestor))
                .andExpect(status().isOk()).andReturn();
        assertThat(json.readTree(opcoes.getResponse().getContentAsString()).path("data").path("grupos")
                .findValuesAsText("id"))
                .contains(leitor.getId().toString())
                .doesNotContain(admin.getId().toString(), financeiro.getId().toString());

        for (String alias : List.of("ADMIN", "ADMINISTRADOR", "SUPER_ADMIN")) {
            GrupoUsuario elevado = grupo(empresa, alias);
            criar(tokenGestor, email, elevado.getId()).andExpect(status().isForbidden());
        }
        criar(tokenGestor, email, admin.getId()).andExpect(status().isForbidden());
        criar(tokenGestor, email, financeiro.getId()).andExpect(status().isForbidden());
        assertThat(usuarios.findByEmailIgnoreCaseAndEmpresaId(email, empresa)).isEmpty();

        alterar(tokenGestor, leitorAlvo, "Promovido", admin.getId()).andExpect(status().isForbidden());
        verificarVinculo(leitorAlvo, leitorAlvo.getNomeCompleto(), leitor.getId());
        alterar(tokenGestor, adminAlvo, "Rebaixado", leitor.getId()).andExpect(status().isForbidden());
        alterar(tokenGestor, financeiroAlvo, "Sem acesso", leitor.getId()).andExpect(status().isForbidden());
        mvc.perform(delete("/usuarios/{id}", adminAlvo.getId()).header("Authorization", tokenGestor))
                .andExpect(status().isForbidden());
        verificarVinculo(adminAlvo, adminAlvo.getNomeCompleto(), admin.getId());
        assertThat(usuarios.findByIdAndEmpresaId(adminAlvo.getId(), empresa).orElseThrow().getAtivo()).isTrue();

        alterar(tokenGestor, leitorAlvo, "Editado", leitor.getId()).andExpect(status().isOk());
        registrarCriado(criar(tokenGestor, "regular" + empresa + "@t.co", leitor.getId()), empresa, leitor.getId());
        registrarCriado(criar(tokenAdmin, email, admin.getId()), empresa, admin.getId());
    }

    private UsuarioRequest pedido(String email, String nome, Long grupoId, Integer versao) {
        return UsuarioRequest.builder().nomeCompleto(nome).email(email).ativo(true)
                .grupoId(grupoId).versao(versao).build();
    }

    private ResultActions criar(String token, String email, Long grupoId) throws Exception {
        UsuarioRequest request = pedido(email, "Conta do teste", grupoId, null);
        request.setSenha("Frase segura de cadastro QA");
        return mvc.perform(post("/usuarios").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request)));
    }

    private ResultActions alterar(String token, Usuario alvo, String nome, Long grupoId) throws Exception {
        return mvc.perform(put("/usuarios/{id}", alvo.getId()).header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(pedido(alvo.getEmail(), nome, grupoId, alvo.getVersao()))));
    }

    private void registrarCriado(ResultActions acao, long empresa, long grupo) throws Exception {
        var resposta = acao.andExpect(status().isOk()).andExpect(jsonPath("$.data.empresaId").value(empresa))
                .andExpect(jsonPath("$.data.grupoId").value(grupo)).andReturn();
        usuariosCriados.add(json.readTree(resposta.getResponse().getContentAsString()).path("data").path("id").asLong());
    }

    private void verificarVinculo(Usuario usuario, String nome, Long grupo) {
        assertThat(jdbc.queryForObject("select nome_completo from usuarios where id=? and empresa_id=?",
                String.class, usuario.getId(), usuario.getEmpresaId())).isEqualTo(nome);
        assertThat(jdbc.queryForObject("select grupo_id from usuarios where id=? and empresa_id=?",
                Long.class, usuario.getId(), usuario.getEmpresaId())).isEqualTo(grupo);
    }

    @AfterEach
    void limparUsuariosDaFixture() {
        for (RegistroHistorico registro : registrosHistoricos.reversed()) {
            jdbc.update("delete from " + registro.tabela() + " where id=?", registro.id());
        }
        for (Long id : usuariosCriados) {
            jdbc.update("delete from logs_acesso where usuario_id=?", id);
            jdbc.update("delete from sessoes_usuario where usuario_id=?", id);
            jdbc.update("delete from perfis_usuario where usuario_id=?", id);
            jdbc.update("delete from usuarios where id=?", id);
        }
    }

    private long empresa(String prefixo) {
        long empresaId = jdbc.queryForObject(
                "insert into empresa (cnpj,nome_fantasia,ativo,data_cadastro) values (?,?,true,now()) returning id",
                Long.class, prefixo + Long.toString(System.nanoTime(), 36), "Empresa " + prefixo);
        jdbc.update("""
                insert into assinaturas_empresas
                    (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status, subscription_ends_at)
                select ?, id, CURRENT_DATE, CURRENT_DATE + 30, 0, 'ATIVO', now() + interval '30 days'
                from planos_assinatura where nivel=3 and ativo
                """, empresaId);
        return empresaId;
    }

    private GrupoUsuario grupo(long empresa, String nome) {
        GrupoUsuario grupo = grupos.save(GrupoUsuario.builder().empresaId(empresa).descricao(nome).ativo(true)
                .sistema(GrupoUsuario.nomeAdministrativo(nome)).build());
        if (grupo.administradorDoSistema()) servicoGrupos.concederTodasAsPermissoes(grupo.getId(), empresa);
        return grupo;
    }

    private Usuario usuario(long empresa, String email, GrupoUsuario grupo) {
        Usuario usuario = usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa)
                .comEmail(email).comSenha(encoder.encode("senha123")).comGrupo(grupo).build());
        usuariosCriados.add(usuario.getId());
        return usuario;
    }

    private String login(Usuario usuario) throws Exception {
        var resposta = mvc.perform(post("/auth/login")
                .header("X-Tenant-Id", Long.toString(usuario.getEmpresaId()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", usuario.getEmail(), "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return "Bearer " + json.readTree(resposta.getResponse().getContentAsString()).path("accessToken").asText();
    }
}
