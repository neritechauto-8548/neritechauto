package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import java.math.BigDecimal;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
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
        var listaEmpresas = json.readTree(empresas.getResponse().getContentAsString()).path("data");
        assertThat(listaEmpresas).hasSize(1);
        assertThat(listaEmpresas.get(0).get("id").asLong()).isEqualTo(empresaA);

        var criado = mvc.perform(post("/v1/recursos/servicos")
                .header("Authorization", "Bearer " + administradorA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dadosServico(
                        "Revisão de integração", "IT" + empresaA, areaA, "150.00", true))))
            .andExpect(status().isOk()).andReturn();
        var criadoJson = json.readTree(criado.getResponse().getContentAsString()).path("data");
        long servicoId = criadoJson.get("id").asLong();

        mvc.perform(get("/v1/recursos/servicos/{id}", servicoId)
                .header("Authorization", "Bearer " + administradorB))
            .andExpect(status().isNotFound());
        mvc.perform(get("/v1/recursos/servicos").header("Authorization", "Bearer " + leitorA))
            .andExpect(status().isForbidden());

        var alteracao = new java.util.HashMap<>(dadosServico("Revisão atualizada", "IT" + empresaA, areaA, "175.50", true));
        alteracao.put("versao", criadoJson.get("versao").asInt());
        mvc.perform(put("/v1/recursos/servicos/{id}", servicoId)
                .header("Authorization", "Bearer " + administradorA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(alteracao)))
            .andExpect(status().isOk());
        mvc.perform(put("/v1/recursos/servicos/{id}", servicoId)
                .header("Authorization", "Bearer " + administradorA)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(alteracao)))
            .andExpect(status().isConflict());

        assertThat(jdbc.queryForObject("select nome from servicos where id=? and empresa_id=?", String.class,
                servicoId, empresaA)).isEqualTo("Revisão atualizada");
        assertThat(jdbc.queryForObject("select preco from precos_servico_empresa where servico_id=? and empresa_id=?",
                BigDecimal.class, servicoId, empresaA)).isEqualByComparingTo("175.50");
        assertThat(jdbc.queryForObject("select count(*) from logs_alteracoes where empresa_id=? and tabela_afetada='servicos'",
                Integer.class, empresaA)).isGreaterThanOrEqualTo(2);

        mvc.perform(delete("/v1/recursos/areas/{id}", areaA)
                .header("Authorization", "Bearer " + administradorA))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message").value("Não é possível excluir esta área porque existem registros vinculados a ela."));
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

    @Test
    void paginaAcessoriosEValidaDuplicidadeVersaoEIsolamento() throws Exception {
        long empresaA = criarEmpresa("AC-A");
        long empresaB = criarEmpresa("AC-B");
        String a = token(empresaA, "a", "ADMIN");
        String b = token(empresaB, "b", "ADMIN");
        String lista = "/v1/recursos/acessorios";
        var cadastrado = enviar(post(lista), a, Map.of("descricao", "  Chave d’água  ", "ativo", false, "checklist", true))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.descricao").value("Chave d’água")).andReturn();
        var registro = json.readTree(cadastrado.getResponse().getContentAsString()).path("data");
        long id = registro.get("id").asLong();
        enviar(post(lista), a, Map.of("descricao", "CHAVE D’ÁGUA", "ativo", false)).andExpect(status().isConflict());
        enviar(post(lista), b, Map.of("descricao", "Chave d’água", "ativo", true)).andExpect(status().isOk());
        mvc.perform(get(lista + "/{id}", id).header("Authorization", "Bearer " + b)).andExpect(status().isNotFound());
        mvc.perform(delete(lista + "/{id}", id).header("Authorization", "Bearer " + b)).andExpect(status().isNotFound());
        var mudanca = Map.of("descricao", "Chave d’água", "ativo", true, "checklist", true, "versao", registro.get("versao").asInt());
        enviar(put(lista + "/{id}", id), b, mudanca).andExpect(status().isNotFound());
        enviar(put(lista + "/{id}", id), a, mudanca).andExpect(status().isOk());
        enviar(put(lista + "/{id}", id), a, mudanca).andExpect(status().isConflict());
        mvc.perform(get(lista + "/checklist").header("Authorization", "Bearer " + a))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].id").value(id));
        mvc.perform(get(lista + "/checklist").header("Authorization", "Bearer " + b))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(0));
        jdbc.update("""
            insert into acessorios_veiculo (empresa_id,descricao,ativo,checklist)
            select ?, 'Equipamento QA ' || lpad(n::text, 2, '0'), true, true from generate_series(1,21) n
            """, empresaA);
        mvc.perform(get(lista + "/pagina").header("Authorization", "Bearer " + a)
                .param("busca", "Equipamento QA").param("pagina", "1").param("tamanho", "20").param("checklist", "true"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(21))
            .andExpect(jsonPath("$.data.registros[0].descricao").value("Equipamento QA 21"));
        mvc.perform(get(lista + "/pagina").header("Authorization", "Bearer " + b).param("busca", "Equipamento QA"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(delete(lista + "/{id}", id).header("Authorization", "Bearer " + a)).andExpect(status().isOk());
        mvc.perform(get(lista + "/{id}", id).header("Authorization", "Bearer " + a)).andExpect(status().isNotFound());
    }

    @Test
    void gravaSomenteUmAcessorioEmDoisCadastrosSimultaneos() throws Exception {
        long empresa = criarEmpresa("AC-SIM");
        String token = token(empresa, "simultaneo", "ADMIN");
        var inicio = new CountDownLatch(1);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            java.util.concurrent.Callable<Integer> cadastrar = () -> {
                assertThat(inicio.await(10, TimeUnit.SECONDS)).isTrue();
                return enviar(post("/v1/recursos/acessorios"), token, Map.of("descricao", "Macaco hidráulico", "ativo", true))
                        .andReturn().getResponse().getStatus();
            };
            var primeira = executor.submit(cadastrar);
            var segunda = executor.submit(cadastrar);
            inicio.countDown();
            assertThat(java.util.List.of(primeira.get(30, TimeUnit.SECONDS), segunda.get(30, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
        }
        assertThat(jdbc.queryForObject("select count(*) from acessorios_veiculo where empresa_id=?", Integer.class, empresa))
                .isEqualTo(1);
    }

    @Test
    void importaServicoComSubareaEAplicaPrecoSomenteNaEmpresaAutenticada() throws Exception {
        long empresaA = criarEmpresa("IMP-A");
        long empresaB = criarEmpresa("IMP-B");
        String a = token(empresaA, "a", "ADMIN");
        String b = token(empresaB, "b", "ADMIN");
        String areas = "/v1/recursos/areas";
        String servicos = "/v1/recursos/servicos";
        var respostaArea = enviar(post(areas), a, Map.of("descricao", "Mecânica & elétrica", "subareas", java.util.List.of(Map.of("descricao", "Freios"))))
                .andExpect(status().isOk()).andReturn();
        var area = json.readTree(respostaArea.getResponse().getContentAsString()).path("data");
        long areaId = area.get("id").asLong();
        long subareaId = area.path("subareas").get(0).get("id").asLong();
        mvc.perform(get(areas + "/{id}", areaId).header("Authorization", "Bearer " + b)).andExpect(status().isNotFound());
        Map<String, Object> linha = Map.of("codigo", "IT-CSV", "descricao", "Avaliação d’óleo", "area", "Mecânica & elétrica", "subarea", "Freios", "unidade", "Hr", "tempo", 1.5, "observacao", "Importado pelo centro QA");
        var servicoImportado = enviar(post(servicos + "/importar"), a, Map.of("servicos", java.util.List.of(linha),
                "precos", java.util.List.of(Map.of("codigo", "IT-CSV", "preco", 150, "custoFixo", 20, "comissao", 5))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.importados").value(1)).andReturn();
        long idExecucaoServico = json.readTree(servicoImportado.getResponse().getContentAsString()).path("data").path("execucaoId").asLong();
        assertThat(jdbc.queryForObject("select status from importacoes_execucoes where id=?", String.class, idExecucaoServico))
                .isEqualTo("CONCLUIDA");
        mvc.perform(get(servicos + "/pagina").header("Authorization", "Bearer " + a).param("codigo", "IT-CSV").param("areaId", "" + areaId))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(1))
            .andExpect(jsonPath("$.data.registros[0].subareaId").value(subareaId))
            .andExpect(jsonPath("$.data.registros[0].observacao").value("Importado pelo centro QA"));
        mvc.perform(get(servicos + "/pagina").header("Authorization", "Bearer " + b).param("codigo", "IT-CSV"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        String leitorA = token(empresaA, "leitor", "LEITOR");
        enviar(post(servicos + "/importar"), leitorA, Map.of("servicos", java.util.List.of(
                Map.of("codigo", "IT-NEGADO", "descricao", "Não deve gravar", "area", "Mecânica & elétrica", "subarea", "", "unidade", "Hr", "tempo", 1)),
                "precos", java.util.List.of()))
            .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("select count(*) from servicos where empresa_id=? and codigo='IT-NEGADO'", Integer.class, empresaA))
            .isZero();
        var duplicadas = java.util.List.of(
                Map.of("codigo", "IT-ROLLBACK", "descricao", "Primeira linha", "area", "Área rollback QA", "subarea", "", "unidade", "Hr", "tempo", 1),
                Map.of("codigo", "IT-ROLLBACK", "descricao", "Código repetido", "area", "Área rollback QA", "subarea", "", "unidade", "Hr", "tempo", 1));
        enviar(post(servicos + "/importar"), a, Map.of("servicos", duplicadas, "precos", java.util.List.of()))
            .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("""
            select count(*) from importacoes_execucoes where empresa_id=? and usuario_id=(
                select id from usuarios where empresa_id=? and email='a' || ? || '@integracao.test'
            ) and tipo_importacao='SERVICOS' and status='REJEITADA'
            """, Integer.class, empresaA, empresaA, empresaA)).isGreaterThan(0);
        assertThat(jdbc.queryForObject("select count(*) from servicos where empresa_id=? and codigo='IT-ROLLBACK'", Integer.class, empresaA))
            .isZero();
        assertThat(jdbc.queryForObject("select count(*) from departamentos_contabio where empresa_id=? and lower(descricao)=lower(?)",
                Integer.class, empresaA, "Área rollback QA"))
            .isZero();
        enviar(post(servicos + "/precos-lote"), a, Map.of("operacao", "SOMAR_VALOR", "valor", 10, "empresasIds", java.util.List.of(empresaA, empresaB)))
            .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("select preco_base from servicos where empresa_id=? and codigo='IT-CSV'", BigDecimal.class, empresaA))
            .isEqualByComparingTo("150.00");
        assertThat(jdbc.queryForObject("select instrucoes_execucao from servicos where empresa_id=? and codigo='IT-CSV'", String.class, empresaA))
            .isEqualTo("Importado pelo centro QA");
        enviar(post(servicos + "/precos-lote"), a, Map.of("operacao", "SOMAR_VALOR", "valor", 10, "empresasIds", java.util.List.of(empresaA)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.alterados").value(1));
        assertThat(jdbc.queryForObject("select preco_base from servicos where empresa_id=? and codigo='IT-CSV'", BigDecimal.class, empresaA))
            .isEqualByComparingTo("160.00");

        Long servicoId = jdbc.queryForObject("select id from servicos where empresa_id=? and codigo='IT-CSV'", Long.class, empresaA);
        Long autor = jdbc.queryForObject("select id from usuarios where empresa_id=? and email=?", Long.class,
                empresaA, "a" + empresaA + "@integracao.test");
        Long marca = jdbc.queryForObject("""
            insert into marcas_veiculos (nome, data_cadastro, data_atualizacao, criado_por, atualizado_por)
            values (?,now(),now(),?,?) returning id
            """, Long.class, "Montadora de homologação " + empresaA, autor, autor);
        String categoria = com.neritech.saas.veiculo.domain.enums.CategoriaVeiculo.values()[0].name();
        Long modeloA = criarModelo(empresaA, marca, "Modelo A", categoria);
        Long modeloB = criarModelo(empresaB, marca, "Modelo B", categoria);
        mvc.perform(get("/v1/recursos/modelos").header("Authorization", "Bearer " + a).param("marcaId", marca.toString()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].id").value(modeloA)).andExpect(jsonPath("$.data.length()").value(1));
        String aplicacoes = servicos + "/" + servicoId + "/aplicacoes";
        enviar(post(aplicacoes), a, Map.of("marcaId", marca, "modeloId", modeloB, "tempo", 1.5)).andExpect(status().isUnprocessableEntity());
        var vinculo = Map.of("marcaId", marca, "modeloId", modeloA, "tempo", 1.5);
        enviar(post(aplicacoes), a, vinculo).andExpect(status().isOk());
        enviar(post(aplicacoes), a, vinculo).andExpect(status().isConflict());
        mvc.perform(get(aplicacoes).header("Authorization", "Bearer " + a))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].modeloId").value(modeloA));
        Long aplicacaoId = jdbc.queryForObject("select id from aplicacoes_servico_modelo where servico_id=? and empresa_id=?", Long.class, servicoId, empresaA);
        var novoTempo = Map.of("tempo", 2.25, "versao", 0);
        enviar(put(aplicacoes + "/{id}", aplicacaoId), a, novoTempo).andExpect(status().isOk());
        enviar(put(aplicacoes + "/{id}", aplicacaoId), a, novoTempo).andExpect(status().isConflict());
        verificarTempoNaOrdem(empresaA, marca, modeloA, servicoId, a);
        mvc.perform(delete(aplicacoes + "/{id}", aplicacaoId).header("Authorization", "Bearer " + a)).andExpect(status().isOk());

        var desativar = Map.of("descricao", "Mecânica & elétrica", "versao", area.get("versao").asInt(), "ativo", false);
        enviar(put(areas + "/{id}", areaId), a, desativar).andExpect(status().isOk());
        enviar(post(servicos), a, dadosServico("Nova manutenção", "IT-INATIVA", areaId, "10.00", true))
                .andExpect(status().isUnprocessableEntity());
    }

    private void verificarTempoNaOrdem(long empresa, long marca, long modelo, long servico, String token) throws Exception {
        Long cliente = jdbc.queryForObject("""
            insert into cliente (empresa_id,tipo_cliente,nome_completo,data_cadastro)
            values (?,'PESSOA_FISICA','Cliente aplicação QA',now()) returning id
            """, Long.class, empresa);
        Long veiculo = jdbc.queryForObject("""
            insert into veiculos (empresa_id,cliente_id,marca_id,modelo_id,placa,data_cadastro)
            values (?,?,?,?,'QA00001',now()) returning id
            """, Long.class, empresa, cliente, marca, modelo);
        Long ordem = jdbc.queryForObject("""
            insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,tipo_os,valor_total,data_cadastro)
            values (?,'OS-APLICACAO-QA',?,?,'MANUTENCAO',0,now()) returning id
            """, Long.class, empresa, cliente, veiculo);
        var item = enviar(post("/v1/itens-os-servicos"), token, Map.of("ordemServicoId", ordem, "servicoId", servico,
                "descricao", "Avaliação d’óleo", "quantidade", 1, "valorUnitario", 160, "valorTotal", 160, "valorFinal", 160))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.tempoExecucaoPrevisto").value(135)).andReturn();
        long id = json.readTree(item.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(jdbc.queryForObject("select tempo_execucao_previsto from itens_os_servicos where id=?", Integer.class, id))
                .isEqualTo(135);
    }

    private Long criarModelo(long empresa, long marca, String nome, String categoria) {
        return jdbc.queryForObject("""
            insert into modelos_veiculos (empresa_id, marca_id, nome, categoria, data_cadastro)
            values (?,?,?,?,now()) returning id
            """, Long.class, empresa, marca, nome, categoria);
    }

    private org.springframework.test.web.servlet.ResultActions enviar(
            org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder rota, String token, Map<String, ?> dados) throws Exception {
        return mvc.perform(rota.header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dados)));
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
        long id = jdbc.queryForObject("insert into empresa (cnpj,nome_fantasia,ativo,data_cadastro) values (?,?,true,now()) returning id",
                Long.class, sufixo + Long.toString(System.nanoTime(), 36), "NERITECH " + sufixo);
        jdbc.update("""
            insert into assinaturas_empresas (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status)
            select ?, id, current_date, current_date+30, 0, 'ATIVO' from planos_assinatura where nivel=3 and ativo limit 1
            """, id);
        return id;
    }

    private long criarArea(long empresaId, String nome) {
        return jdbc.queryForObject("""
            insert into departamentos_contabio (empresa_id,codigo,descricao,ativo,ordem,data_cadastro,versao)
            values (?,?,?,true,0,now(),0) returning id
            """, Long.class, empresaId, "IT-" + java.util.UUID.randomUUID().toString().substring(0, 12), nome);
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
