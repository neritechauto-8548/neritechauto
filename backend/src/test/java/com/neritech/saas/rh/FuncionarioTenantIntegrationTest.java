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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import java.util.HashMap;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class FuncionarioTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void jwtDaEmpresaAProtegeLeituraMutacoesFotosEFksDaEmpresaB() throws Exception {
        long a = empresa("A");
        long b = empresa("B");
        long funcionarioA = funcionario(a, "A");
        long funcionarioB = funcionario(b, "B");
        long cargoB = jdbc.queryForObject(
                "insert into cargos (empresa_id, nome, data_cadastro, versao) values (?, 'Cargo B', now(), 0) returning id",
                Long.class, b);
        long departamentoB = jdbc.queryForObject(
                "insert into departamentos_contabio (empresa_id, codigo, descricao, ativo, ordem, data_cadastro, versao) values (?, 'TESTE-B', 'Depto B', true, 0, now(), 0) returning id",
                Long.class, b);
        String tokenA = login(a, "a" + a + "@t.co", "ADMIN");
        String tokenB = login(b, "b" + b + "@t.co", "ADMIN");
        String viewerA = login(a, "v" + a + "@t.co", "LEITOR");
        long usuarioB = usuarios.findByEmailIgnoreCase("b" + b + "@t.co").orElseThrow().getId();
        long usuarioA = usuarios.findByEmailIgnoreCaseAndEmpresaId("a" + a + "@t.co", a).orElseThrow().getId();

        mvc.perform(get("/v1/rh/funcionarios/{id}", funcionarioA)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk());
        mvc.perform(get("/v1/rh/funcionarios/{id}", funcionarioB)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());
        mvc.perform(get("/v1/rh/funcionarios/{id}", funcionarioB)
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isOk());
        mvc.perform(get("/v1/rh/funcionarios/{id}", funcionarioA)
                .header("Authorization", "Bearer " + viewerA)).andExpect(status().isForbidden());
        mvc.perform(patch("/v1/rh/funcionarios/{id}/situacao", funcionarioA)
                .header("Authorization", "Bearer " + viewerA).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"INATIVO\",\"versao\":0}")).andExpect(status().isForbidden());
        mvc.perform(patch("/v1/rh/funcionarios/{id}/situacao", funcionarioB)
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"INATIVO\",\"versao\":0}")).andExpect(status().isNotFound());
        mvc.perform(get("/v1/rh/funcionarios/{id}", Long.MAX_VALUE)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());

        mvc.perform(get("/v1/rh/funcionarios").param("empresaId", Long.toString(a))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(funcionarioA));
        mvc.perform(get("/v1/rh/funcionarios").param("empresaId", Long.toString(a))
                .param("nomeCompleto", "não-existe").param("size", "20")
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/v1/rh/funcionarios").param("empresaId", Long.toString(b))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isForbidden());
        mvc.perform(get("/v1/rh/funcionarios/usuario/{id}", usuarioB)
                .param("empresaId", Long.toString(a))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());

        mvc.perform(put("/v1/rh/funcionarios/{id}", funcionarioB)
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content(payload(a, "ALTERADO", null, null, null))).andExpect(status().isNotFound());
        mvc.perform(delete("/v1/rh/funcionarios/{id}", funcionarioB)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());
        mvc.perform(multipart("/v1/rh/funcionarios/{id}/foto", funcionarioB)
                .file(new MockMultipartFile("file", "foto.png", "image/png", new byte[]{1, 2, 3}))
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());
        mvc.perform(get("/v1/rh/funcionarios/{id}/foto", funcionarioB)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isNotFound());
        mvc.perform(post("/v1/rh/funcionarios").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(b, "FORJADO", null, null, null)))
                .andExpect(status().isForbidden());

        mvc.perform(post("/v1/rh/funcionarios").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, "FK-CARGO", cargoB, null, null)))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/rh/funcionarios").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, "FK-DEP", null, departamentoB, null)))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/rh/funcionarios").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, "FK-USUARIO", null, null, usuarioB)))
                .andExpect(status().isNotFound());

        assertThat(jdbc.queryForObject("select nome_completo from funcionarios where id=?", String.class, funcionarioB))
                .isEqualTo("Funcionário B");
        assertThat(jdbc.queryForObject("select count(*) from funcionarios where empresa_id=?", Integer.class, b)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from funcionarios where empresa_id=?", Integer.class, a)).isEqualTo(1);

        mvc.perform(put("/v1/rh/funcionarios/{id}", funcionarioA)
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content(payload(a, "EDITADO-A", null, null, null))).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select matricula from funcionarios where id=?", String.class, funcionarioA))
                .isEqualTo("EDITADO-A");
        mvc.perform(put("/v1/rh/funcionarios/{id}", funcionarioA)
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content(payload(a, "EDITADO-A", null, null, usuarioA))).andExpect(status().isOk());
        mvc.perform(post("/v1/rh/funcionarios").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload(a, "OUTRA", null, null, usuarioA))).andExpect(status().isConflict());

        // Referência operacional em cascata deve permanecer apontando ao cadastro.
        jdbc.update("update funcionarios set usuario_id=null where id=?", funcionarioA);
        jdbc.update("insert into comissoes (empresa_id, funcionario_id, periodo_referencia, valor_base, percentual_comissao, valor_comissao, data_competencia, data_cadastro, versao) " +
                "values (?, ?, '2026-10', 100, 10, 10, CURRENT_DATE, now(), 0)", a, funcionarioA);
        mvc.perform(delete("/v1/rh/funcionarios/{id}", funcionarioA)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isConflict());
        int versao = jdbc.queryForObject("select versao from funcionarios where id=?", Integer.class, funcionarioA);
        mvc.perform(patch("/v1/rh/funcionarios/{id}/situacao", funcionarioA)
                .header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("status", "INATIVO", "versao", versao))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("INATIVO"));
        assertThat(jdbc.queryForObject("select count(*) from comissoes where funcionario_id=?", Integer.class, funcionarioA)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select status from funcionarios where id=?", String.class, funcionarioA)).isEqualTo("INATIVO");
        assertThat(jdbc.queryForObject("select count(*) from funcionarios where id=?", Integer.class, funcionarioB)).isEqualTo(1);
    }

    @Test
    void cadastroValidaCamposNormalizaCpfEControlaVersao() throws Exception {
        long empresa = empresa("crud");
        String token = login(empresa, "crud" + empresa + "@t.co", "ADMIN");
        String url = "/v1/rh/funcionarios";
        String bearer = "Bearer " + token;
        var body = new HashMap<String, Object>();
        body.put("empresaId", empresa);
        body.put("nomeCompleto", "  João D'Ávila-Silva  ");
        body.put("cpf", "529.982.247-25");

        mvc.perform(post(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnprocessableEntity());
        var invalidos = Map.of("nomeCompleto", "   ", "cpf", "111.111.111-11", "cep", "abc12345678",
                "logradouro", "a".repeat(256), "comissaoPecas", 100.01, "salarioBase", 100000000,
                "dataNascimento", "2099-01-01", "estado", "ZZ");
        for (var invalido : invalidos.entrySet()) {
            var invalida = new HashMap<>(body);
            invalida.put(invalido.getKey(), invalido.getValue());
            mvc.perform(post(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(invalida))).andExpect(status().is4xxClientError());
        }
        var extra = new HashMap<>(body);
        extra.put("campoInexistente", true);
        mvc.perform(post(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(extra))).andExpect(status().isBadRequest());
        var datas = new HashMap<>(body);
        datas.put("dataAdmissao", "2024-01-01");
        datas.put("dataDemissao", "2023-01-01");
        datas.put("status", "DEMITIDO");
        mvc.perform(post(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(datas))).andExpect(status().isBadRequest());

        var criado = mvc.perform(post(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body))).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.nomeCompleto").value("João D'Ávila-Silva"))
                .andExpect(jsonPath("$.data.cpf").value("52998224725"))
                .andExpect(jsonPath("$.data.usuarioId").doesNotExist())
                .andReturn();
        var dados = json.readTree(criado.getResponse().getContentAsByteArray()).path("data");
        long id = dados.path("id").asLong();
        int versao = dados.path("versao").asInt();
        body.put("cpf", "52998224725");
        mvc.perform(post(url).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body))).andExpect(status().isConflict());

        body.put("versao", versao);
        mvc.perform(put(url + "/{id}", id).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.versao").value(versao));
        body.put("nomeCompleto", "João Atualizado");
        mvc.perform(put(url + "/{id}", id).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.versao").value(versao + 1));
        mvc.perform(put(url + "/{id}", id).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body))).andExpect(status().isConflict());
        mvc.perform(get(url + "/{id}", id).header("Authorization", bearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.nomeCompleto").value("João Atualizado"));
        mvc.perform(multipart(url + "/{id}/foto", id)
                .file(new MockMultipartFile("file", "foto.png", "image/png", new byte[]{1, 2, 3}))
                .header("Authorization", bearer)).andExpect(status().isBadRequest());
        var foto = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB),
                "png", foto);
        mvc.perform(multipart(url + "/{id}/foto", id)
                .file(new MockMultipartFile("file", "foto.png", "image/png", foto.toByteArray()))
                .header("Authorization", bearer)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fotoFuncionarioUrl").value("/api" + url + "/" + id + "/foto"));
        mvc.perform(get(url + "/{id}/foto", id).header("Authorization", bearer))
                .andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_PNG));
        mvc.perform(delete(url + "/{id}/foto", id).header("Authorization", bearer))
                .andExpect(status().isNoContent());
        mvc.perform(delete(url + "/{id}", id).header("Authorization", bearer)).andExpect(status().isNoContent());
        mvc.perform(get(url + "/{id}", id).header("Authorization", bearer)).andExpect(status().isNotFound());
    }

    @Test
    void somenteUmCadastroConcorrenteComMesmoCpfPersiste() throws Exception {
        long empresa = empresa("corrida");
        String token = login(empresa, "corrida" + empresa + "@t.co", "ADMIN");
        String body = json.writeValueAsString(Map.of("empresaId", empresa,
                "nomeCompleto", "QA concorrência", "cpf", "935.411.347-80"));
        var inicio = new java.util.concurrent.CyclicBarrier(2);
        java.util.concurrent.Callable<Integer> cadastrar = () -> {
            inicio.await(10, java.util.concurrent.TimeUnit.SECONDS);
            return mvc.perform(post("/v1/rh/funcionarios")
                    .header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                    .content(body)).andReturn().getResponse().getStatus();
        };
        try (var executor = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var primeiro = executor.submit(cadastrar);
            var segundo = executor.submit(cadastrar);
            assertThat(java.util.List.of(primeiro.get(20, java.util.concurrent.TimeUnit.SECONDS),
                    segundo.get(20, java.util.concurrent.TimeUnit.SECONDS))).containsExactlyInAnyOrder(201, 409);
        }
        assertThat(jdbc.queryForObject("select count(*) from funcionarios where empresa_id=?", Integer.class, empresa))
                .isEqualTo(1);
    }

    @Test
    void filtroAvancadoPesquisaServidorSemCruzarEmpresas() throws Exception {
        long empresaA = empresa("X");
        long empresaB = empresa("Y");
        long funcionarioA = funcionario(empresaA, "FiltroA");
        long funcionarioB = funcionario(empresaA, "FiltroB");
        long funcionarioExterno = funcionario(empresaB, "FiltroC");
        long cargo = jdbc.queryForObject(
                "insert into cargos (empresa_id,nome,data_cadastro,versao) values (?, 'Orçamentista', now(), 0) returning id",
                Long.class, empresaA);
        jdbc.update("update funcionarios set nome_completo='Maria Almeida', matricula='REG-123', status='ATIVO', cargo_id=? where id=?",
                cargo, funcionarioA);
        jdbc.update("update funcionarios set nome_completo='João Almeida', matricula='REG-124', status='INATIVO' where id=?",
                funcionarioB);
        jdbc.update("update funcionarios set nome_completo='Maria Externa', matricula='REG-EX', status='ATIVO' where id=?",
                funcionarioExterno);
        String tokenA = login(empresaA, "filtro" + empresaA + "@t.co", "ADMIN");

        mvc.perform(get("/v1/rh/funcionarios")
                .param("empresaId", Long.toString(empresaA)).param("size", "20")
                .param("nome", "maria").param("funcao", "orçamen")
                .param("registro", "REG-12").param("status", "ATIVO")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(funcionarioA));

        // Funcionário sem cargo não deve ser excluído quando a função não foi filtrada.
        mvc.perform(get("/v1/rh/funcionarios")
                .param("empresaId", Long.toString(empresaA)).param("size", "20")
                .param("nome", "joão")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(funcionarioB));

        mvc.perform(get("/v1/rh/funcionarios")
                .param("empresaId", Long.toString(empresaA)).param("size", "20")
                .param("nome", "maria").param("registro", "REG-EX")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));

        mvc.perform(get("/v1/rh/funcionarios")
                .param("empresaId", Long.toString(empresaB)).param("size", "20")
                .param("nome", "maria")
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());

        mvc.perform(get("/v1/rh/funcionarios")
                .param("empresaId", Long.toString(empresaA)).param("size", "20")
                .param("nome", "x".repeat(121))
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void inativarFuncionarioRevogaSessoesDaContaVinculada() throws Exception {
        long empresa = empresa("acesso");
        long funcionario = funcionario(empresa, "Acesso");
        String administrador = login(empresa, "autor" + empresa + "@t.co", "ADMIN");
        String email = "funcionario" + empresa + "@t.co";
        login(empresa, email, "LEITOR");
        long usuarioId = usuarios.findByEmailIgnoreCaseAndEmpresaId(email, empresa).orElseThrow().getId();
        jdbc.update("update funcionarios set usuario_id=?,status='ATIVO' where id=? and empresa_id=?",
                usuarioId, funcionario, empresa);
        mvc.perform(patch("/v1/rh/funcionarios/{id}/situacao", funcionario)
                .header("Authorization", "Bearer " + administrador).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"INATIVO\",\"versao\":0}")).andExpect(status().isOk());
        assertThat(jdbc.queryForObject(
                "select count(*) from sessoes_usuario where empresa_id=? and usuario_id=? and ativo=true",
                Integer.class, empresa, usuarioId)).isZero();
        assertThat(jdbc.queryForObject("select usuario_id from funcionarios where empresa_id=? and id=?",
                Long.class, empresa, funcionario)).isEqualTo(usuarioId);
    }

    @Test
    void regrasDeComissaoRespeitamEmpresaPermissaoEPercentual() throws Exception {
        long empresaA = empresa("regraA"), empresaB = empresa("regraB");
        long funcionarioA = funcionario(empresaA, "RegraA"), funcionarioB = funcionario(empresaB, "RegraB");
        String adminA = login(empresaA, "regraa" + empresaA + "@t.co", "ADMIN");
        String adminB = login(empresaB, "regrab" + empresaB + "@t.co", "ADMIN");
        String leitor = login(empresaA, "leitorregra" + empresaA + "@t.co", "LEITOR");
        String regras = "/v1/rh/regras-comissao";
        var pedido = new HashMap<String, Object>(Map.of("empresaId", empresaA, "funcionarioId", funcionarioA,
                "percentual", 10, "sobreServico", "SIM", "dataInicio", "2026-01-01T00:00:00"));
        var criada = mvc.perform(post(regras).header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(pedido)))
                .andExpect(status().isCreated()).andReturn();
        long regra = json.readTree(criada.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(regra).isPositive();
        mvc.perform(get(regras + "/funcionario/{id}", funcionarioA).header("Authorization", "Bearer " + leitor))
                .andExpect(status().isForbidden());
        mvc.perform(get(regras + "/funcionario/{id}", funcionarioA).header("Authorization", "Bearer " + adminB))
                .andExpect(status().isNotFound());
        mvc.perform(delete(regras + "/{id}", regra).header("Authorization", "Bearer " + adminB))
                .andExpect(status().isNotFound());
        pedido.put("funcionarioId", funcionarioB);
        mvc.perform(post(regras).header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(pedido)))
                .andExpect(status().isNotFound());
        pedido.put("funcionarioId", funcionarioA);
        pedido.put("percentual", 101);
        mvc.perform(post(regras).header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(pedido)))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(get(regras + "/funcionario/{id}", funcionarioA).header("Authorization", "Bearer " + adminA))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1));
    }

    @Test
    void documentosDeFuncionarioExigemPermissaoEEmpresa() throws Exception {
        long empresaA = empresa("docA"), empresaB = empresa("docB");
        long funcionarioA = funcionario(empresaA, "DocA"), funcionarioB = funcionario(empresaB, "DocB");
        String adminA = login(empresaA, "doca" + empresaA + "@t.co", "ADMIN");
        String adminB = login(empresaB, "docb" + empresaB + "@t.co", "ADMIN");
        String leitor = login(empresaA, "docleitor" + empresaA + "@t.co", "LEITOR");
        String rota = "/v1/rh/documentos";
        String documentoA = json.writeValueAsString(Map.of("funcionarioId", funcionarioA,
                "tipoDocumento", com.neritech.saas.rh.domain.enums.TipoDocumento.values()[0].name()));
        var criado = mvc.perform(post(rota).header("Authorization", "Bearer " + adminA)
                .contentType(MediaType.APPLICATION_JSON).content(documentoA)).andExpect(status().isCreated()).andReturn();
        long id = json.readTree(criado.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(id).isPositive();
        mvc.perform(get(rota + "/{id}", id).header("Authorization", "Bearer " + leitor))
                .andExpect(status().isForbidden());
        mvc.perform(get(rota + "/{id}", id).header("Authorization", "Bearer " + adminB))
                .andExpect(status().isNotFound());
        mvc.perform(get(rota + "/funcionario/{id}", funcionarioB).header("Authorization", "Bearer " + adminA))
                .andExpect(status().isNotFound());
        mvc.perform(delete(rota + "/{id}", id).header("Authorization", "Bearer " + adminB))
                .andExpect(status().isNotFound());
        mvc.perform(get(rota + "/{id}", id).header("Authorization", "Bearer " + adminA))
                .andExpect(status().isOk());
    }

    private long empresa(String suffix) {
        long id = jdbc.queryForObject("insert into empresa (cnpj, nome_fantasia, ativo, data_cadastro) values (?, ?, true, now()) returning id",
                Long.class, suffix + Long.toString(System.nanoTime(), 36), "Teste " + suffix);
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
                "insert into funcionarios (empresa_id, matricula, nome_completo, data_admissao, data_cadastro, versao) values (?, ?, ?, CURRENT_DATE, now(), 0) returning id",
                Long.class, empresa, "MAT" + suffix + empresa, "Funcionário " + suffix);
    }
    private String payload(long empresa, String matricula, Long cargo, Long departamento, Long usuario) throws Exception {
        Map<String, Object> body = new HashMap<>();
        body.put("empresaId", empresa);
        body.put("versao", usuario == null ? 0 : 1);
        body.put("matricula", matricula);
        body.put("nomeCompleto", "Tentativa interempresa");
        body.put("cpf", "52998224725");
        body.put("dataAdmissao", "2026-01-01");
        body.put("cep", "50000000");
        body.put("logradouro", "Rua Teste");
        body.put("bairro", "Centro");
        body.put("cidade", "Recife");
        body.put("estado", "PE");
        if (cargo != null) body.put("cargoId", cargo);
        if (departamento != null) body.put("departamentoId", departamento);
        if (usuario != null) body.put("usuarioId", usuario);
        return json.writeValueAsString(body);
    }
    private String login(long empresa, String email, String role) throws Exception {
        var funcao = funcoes.save(TestDataBuilder.umGrupoUsuario().comNome(role).comEmpresaId(empresa).build());
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode("senha123")) .comGrupo(funcao).build());
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
