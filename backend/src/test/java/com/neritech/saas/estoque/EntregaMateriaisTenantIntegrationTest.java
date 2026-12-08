package com.neritech.saas.estoque;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class EntregaMateriaisTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;
    @Autowired JasperRelatorioService jasper;

    @Test
    void entregaDevolveParcialmenteGeraPdfEIsolaEmpresa() throws Exception {
        Fixture f = fixture("INSUMO", 5, 10);
        Fixture outraEmpresa = fixture("INSUMO", 2, 4);
        GrupoUsuario grupoInativo = grupos.save(TestDataBuilder.umGrupoUsuario().comNome("QA_INATIVO").comEmpresaId(f.empresaId()).build());
        String inativoEmail = "inactive-" + UUID.randomUUID() + "@qa.test";
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(f.empresaId()).comNomeCompleto("Colaborador inativo QA")
                .comEmail(inativoEmail).comSenha(encoder.encode("senha123")).comGrupo(grupoInativo).inativo().build());
        GrupoUsuario grupoOutroTenant = grupos.save(TestDataBuilder.umGrupoUsuario().comNome("QA_TENANT_B").comEmpresaId(outraEmpresa.empresaId()).build());
        String outroEmail = "other-" + UUID.randomUUID() + "@qa.test";
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(outraEmpresa.empresaId()).comNomeCompleto("Colaborador tenant B")
                .comEmail(outroEmail).comSenha(encoder.encode("senha123")).comGrupo(grupoOutroTenant).build());
        JsonNode opcoes = dados(mvc.perform(get("/v1/entregas-materiais/opcoes")
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(opcoes.path("empresa").isObject()).isTrue();
        assertThat(opcoes.path("colaboradores").toString()).contains("Colaborador QA");
        assertThat(opcoes.path("colaboradores").toString()).doesNotContain("Colaborador inativo QA", "Colaborador tenant B");
        assertThat(jdbc.queryForObject("select nome_fantasia from empresa where id=?", String.class, f.empresaId())).isEqualTo("Oficina QA");

        JsonNode catalogo = dados(mvc.perform(get("/v1/entregas-materiais/catalogo")
                .param("tipo", "INSUMO").param("ordemId", String.valueOf(f.ordemId()))
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(catalogo.toString()).contains(String.valueOf(f.produtoId()), "Material");
        assertThat(catalogo.get(0).path("quantidadeSolicitada").asInt()).isEqualTo(5);
        assertThat(catalogo.get(0).path("quantidadeEntregue").asInt()).isZero();
        assertThat(catalogo.get(0).path("quantidadePendente").asInt()).isEqualTo(5);
        assertThat(catalogo.get(0).path("quantidadeDisponivel").asInt()).isEqualTo(10);

        long clienteOutraEmpresa = jdbc.queryForObject("insert into cliente (empresa_id,tipo_cliente,nome_completo) values (?,'PESSOA_FISICA','Cliente QA tenant B') returning id", Long.class, outraEmpresa.empresaId());
        long veiculoOutraEmpresa = jdbc.queryForObject("insert into veiculos (empresa_id,cliente_id,placa) values (?,?,?) returning id", Long.class,
                outraEmpresa.empresaId(), clienteOutraEmpresa, "QA" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        jdbc.update("update ordens_servico set veiculo_id=? where id=? and empresa_id=?", veiculoOutraEmpresa, f.ordemId(), f.empresaId());
        JsonNode catalogoComReferenciaDivergente = dados(mvc.perform(get("/v1/entregas-materiais/catalogo")
                .param("tipo", "INSUMO").param("ordemId", String.valueOf(f.ordemId()))
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(catalogoComReferenciaDivergente.get(0).path("placa").asText()).isEmpty();
        JsonNode ordensComReferenciaDivergente = dados(mvc.perform(get("/v1/entregas-materiais/ordens")
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(ordensComReferenciaDivergente.get(0).path("placa").asText()).isEmpty();

        MvcResult entrega = criar(f.empresaId(), f.token(), corpo("ENTREGA", f.produtoId(), f.itemOsId(), f.ordemId(), null, 3, LocalDate.now()));
        assertThat(entrega.getResponse().getStatus()).isEqualTo(201);
        JsonNode resposta = json.readTree(entrega.getResponse().getContentAsString());
        JsonNode documento = resposta.path("data").isObject() ? resposta.path("data") : resposta;
        long entregaId = documento.path("id").asLong();
        long origemId = documento.path("itens").get(0).path("id").asLong();
        assertThat(entregaId).isPositive();
        assertThat(origemId).isPositive();
        assertThat(estoque(f)).isEqualByComparingTo("7.00");
        assertThat(movimentos(f, "SAIDA")).isEqualTo(1);
        assertThat(jdbc.queryForMap("select quantidade_anterior,quantidade_atual from movimentacoes_estoque where empresa_id=? and produto_id=? and tipo_movimentacao='SAIDA'", f.empresaId(), f.produtoId()))
                .containsEntry("quantidade_anterior", new BigDecimal("10.00"))
                .containsEntry("quantidade_atual", new BigDecimal("7.00"));

        JsonNode detalhe = dados(mvc.perform(get("/v1/entregas-materiais/{id}", entregaId)
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(detalhe.path("entreguePor").asText()).isEqualTo("Colaborador QA");
        assertThat(detalhe.path("itens").get(0).path("quantidade").decimalValue()).isEqualByComparingTo("3.00");
        assertThat(detalhe.path("itens").get(0).path("placa").asText()).isEmpty();
        JsonNode catalogoAposEntrega = dados(mvc.perform(get("/v1/entregas-materiais/catalogo")
                .param("tipo", "INSUMO").param("ordemId", String.valueOf(f.ordemId()))
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(catalogoAposEntrega.get(0).path("quantidadeEntregue").asInt()).isEqualTo(3);
        assertThat(catalogoAposEntrega.get(0).path("quantidadePendente").asInt()).isEqualTo(2);
        JsonNode busca = dados(mvc.perform(get("/v1/entregas-materiais").param("busca", "Recebedor QA")
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(busca.toString()).contains(String.valueOf(entregaId));
        for (String termo : List.of("ENTREGA", "Recebedor", String.valueOf(entregaId))) {
            JsonNode resultadoBusca = dados(mvc.perform(get("/v1/entregas-materiais").param("busca", termo)
                    .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                    .andExpect(status().isOk()).andReturn());
            assertThat(resultadoBusca.toString()).contains(String.valueOf(entregaId));
        }

        mvc.perform(get("/v1/entregas-materiais/devolucoes-pendentes")
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.data[0].quantidadePendente").value(3));
        JsonNode buscaPendente = dados(mvc.perform(get("/v1/entregas-materiais/devolucoes-pendentes").param("busca", "Material")
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(buscaPendente.size()).isEqualTo(1);

        MvcResult devolucao = criar(f.empresaId(), f.token(), corpo("DEVOLUCAO", f.produtoId(), null, null, origemId, 1, LocalDate.now()));
        assertThat(devolucao.getResponse().getStatus()).isEqualTo(201);
        assertThat(estoque(f)).isEqualByComparingTo("8.00");
        assertThat(movimentos(f, "DEVOLUCAO")).isEqualTo(1);
        assertThat(jdbc.queryForMap("select quantidade_anterior,quantidade_atual from movimentacoes_estoque where empresa_id=? and produto_id=? and tipo_movimentacao='DEVOLUCAO'", f.empresaId(), f.produtoId()))
                .containsEntry("quantidade_anterior", new BigDecimal("7.00"))
                .containsEntry("quantidade_atual", new BigDecimal("8.00"));
        assertThat(jdbc.queryForObject("select count(*) from itens_entregas_materiais where item_entrega_origem_id=?", Integer.class, origemId)).isEqualTo(1);
        JsonNode pendenteDepoisDaDevolucao = dados(mvc.perform(get("/v1/entregas-materiais/devolucoes-pendentes")
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(pendenteDepoisDaDevolucao.get(0).path("quantidadePendente").decimalValue()).isEqualByComparingTo("2.00");
        JsonNode catalogoDepoisDaDevolucao = dados(mvc.perform(get("/v1/entregas-materiais/catalogo")
                .param("tipo", "INSUMO").param("ordemId", String.valueOf(f.ordemId()))
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(catalogoDepoisDaDevolucao.get(0).path("quantidadeEntregue").asInt()).isEqualTo(2);
        assertThat(catalogoDepoisDaDevolucao.get(0).path("quantidadePendente").asInt()).isEqualTo(3);

        MvcResult excessoDevolucao = criar(f.empresaId(), f.token(), corpo("DEVOLUCAO", f.produtoId(), null, null, origemId, 3, LocalDate.now()));
        assertThat(excessoDevolucao.getResponse().getStatus()).isEqualTo(422);
        assertThat(estoque(f)).isEqualByComparingTo("8.00");
        assertThat(jdbc.queryForObject("select count(*) from entregas_materiais where empresa_id=?", Integer.class, f.empresaId())).isEqualTo(2);
        MvcResult devolucaoFinal = criar(f.empresaId(), f.token(), corpo("DEVOLUCAO", f.produtoId(), null, null, origemId, 2, LocalDate.now()));
        assertThat(devolucaoFinal.getResponse().getStatus()).isEqualTo(201);
        assertThat(estoque(f)).isEqualByComparingTo("10.00");
        JsonNode devolucaoDocumento = json.readTree(devolucaoFinal.getResponse().getContentAsString());
        long devolucaoId = devolucaoDocumento.path("data").path("id").asLong();
        MvcResult pdfDevolucao = mvc.perform(get("/v1/entregas-materiais/{id}/relatorio", devolucaoId)
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn();
        assertThat(pdfDevolucao.getResponse().getContentAsByteArray()).startsWith("%PDF-".getBytes());
        assertThat(textoPdf(pdfDevolucao.getResponse().getContentAsByteArray()))
                .contains("Oficina QA", "Devolução de material", "Colaborador QA", "Recebedor QA", "Material");
        JsonNode pendentesDepoisDaDevolucaoTotal = dados(mvc.perform(get("/v1/entregas-materiais/devolucoes-pendentes")
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(pendentesDepoisDaDevolucaoTotal).isEmpty();

        MvcResult pdf = mvc.perform(get("/v1/entregas-materiais/{id}/relatorio", entregaId)
                .header("Authorization", "Bearer " + f.token()).header("X-Tenant-Id", f.empresaId()))
                .andExpect(status().isOk()).andReturn();
        assertThat(pdf.getResponse().getContentAsByteArray()).startsWith("%PDF-".getBytes());
        assertThat(pdf.getResponse().getContentType()).startsWith(MediaType.APPLICATION_PDF_VALUE);
        Map<String,Object> parametrosPdf = new HashMap<>();
        parametrosPdf.put("NOME_EMPRESA", "Oficina QA"); parametrosPdf.put("CNPJ_EMPRESA", "12345678000199");
        parametrosPdf.put("TITULO", "Entrega de material"); parametrosPdf.put("DATA_OPERACAO", "2026-12-03");
        parametrosPdf.put("ENTREGUE_POR", "Colaborador QA"); parametrosPdf.put("RECEBIDO_POR", "Recebedor QA");
        parametrosPdf.put("TOTAL_ITENS", 1); parametrosPdf.put("TOTAL_QUANTIDADE", 3d);
        Map<String,Object> itemPdf = Map.of("numeroOs", "OS-QA", "descricao", "Material QA", "codigoInterno", "QA-01",
                "tipoProduto", "INSUMO", "quantidadeSolicitada", new BigDecimal("5"), "quantidade", new BigDecimal("3"));
        byte[] pdfDireto = jasper.gerarRelatorioPdf("entrega_materiais", parametrosPdf, List.of(itemPdf));
        assertThat(textoPdf(pdfDireto))
                .contains("Oficina QA", "Entrega de material");
        assertThat(textoPdf(pdf.getResponse().getContentAsByteArray()))
                .contains("Oficina QA", "Entrega de material", "Colaborador QA", "Recebedor QA",
                        LocalDate.now().toString(), "Material");

        JsonNode listaOutraEmpresa = dados(mvc.perform(get("/v1/entregas-materiais")
                .header("Authorization", "Bearer " + outraEmpresa.token()).header("X-Tenant-Id", outraEmpresa.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(listaOutraEmpresa.toString()).doesNotContain(String.valueOf(entregaId));
        JsonNode catalogoOutraEmpresa = dados(mvc.perform(get("/v1/entregas-materiais/catalogo")
                .param("tipo", "INSUMO").param("ordemId", String.valueOf(f.ordemId()))
                .header("Authorization", "Bearer " + outraEmpresa.token()).header("X-Tenant-Id", outraEmpresa.empresaId()))
                .andExpect(status().isOk()).andReturn());
        assertThat(catalogoOutraEmpresa).isEmpty();
        mvc.perform(get("/v1/entregas-materiais/{id}", entregaId)
                .header("Authorization", "Bearer " + outraEmpresa.token()).header("X-Tenant-Id", outraEmpresa.empresaId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/entregas-materiais/{id}/relatorio", entregaId)
                .header("Authorization", "Bearer " + outraEmpresa.token()).header("X-Tenant-Id", outraEmpresa.empresaId()))
                .andExpect(status().isNotFound());
    }

    @Test
    void rejeitaPecaAvulsaPrecisaoExcedenteDataFuturaEReverteOperacaoParcial() throws Exception {
        Fixture peca = fixture("PECA", 2, 10);
        MvcResult avulsa = criar(peca.empresaId(), peca.token(), corpo("ENTREGA", peca.produtoId(), null, null, null, 1, LocalDate.now()));
        assertThat(avulsa.getResponse().getStatus()).isEqualTo(422);
        assertThat(jdbc.queryForObject("select count(*) from entregas_materiais where empresa_id=?", Integer.class, peca.empresaId())).isZero();
        assertThat(estoque(peca)).isEqualByComparingTo("10.00");

        Fixture insumo = fixture("INSUMO", 2, 10);
        MvcResult acimaDoSolicitado = criar(insumo.empresaId(), insumo.token(), corpo("ENTREGA", insumo.produtoId(), insumo.itemOsId(), insumo.ordemId(), null, 3, LocalDate.now()));
        assertThat(acimaDoSolicitado.getResponse().getStatus()).isEqualTo(422);
        Fixture avulsoValido = fixture("INSUMO", 2, 10);
        MvcResult avulsaInsumo = criar(avulsoValido.empresaId(), avulsoValido.token(),
                corpo("ENTREGA", avulsoValido.produtoId(), null, null, null, 1, LocalDate.now()));
        assertThat(avulsaInsumo.getResponse().getStatus()).isEqualTo(201);
        assertThat(estoque(avulsoValido)).isEqualByComparingTo("9.00");
        assertThat(movimentos(avulsoValido, "SAIDA")).isEqualTo(1);

        MvcResult fracionada = criar(insumo.empresaId(), insumo.token(), corpo("ENTREGA", insumo.produtoId(), null, null, null, new BigDecimal("1.001"), LocalDate.now()));
        assertThat(fracionada.getResponse().getStatus()).isEqualTo(422);
        MvcResult futura = criar(insumo.empresaId(), insumo.token(), corpo("ENTREGA", insumo.produtoId(), null, null, null, 1, LocalDate.now().plusDays(1)));
        assertThat(futura.getResponse().getStatus()).isEqualTo(422);
        assertThat(estoque(insumo)).isEqualByComparingTo("10.00");

        Fixture produtoDeOutraEmpresa = fixture("INSUMO", 2, 10);
        MvcResult produtoCruzado = criar(insumo.empresaId(), insumo.token(),
                corpo("ENTREGA", produtoDeOutraEmpresa.produtoId(), null, null, null, 1, LocalDate.now()));
        assertThat(produtoCruzado.getResponse().getStatus()).isEqualTo(404);
        Fixture produtoInativo = fixture("INSUMO", 2, 10);
        jdbc.update("update produtos set ativo=false where id=? and empresa_id=?", produtoInativo.produtoId(), produtoInativo.empresaId());
        MvcResult tentativaInativa = criar(produtoInativo.empresaId(), produtoInativo.token(),
                corpo("ENTREGA", produtoInativo.produtoId(), null, null, null, 1, LocalDate.now()));
        assertThat(tentativaInativa.getResponse().getStatus()).isEqualTo(404);
        assertThat(jdbc.queryForObject("select count(*) from entregas_materiais where empresa_id=?", Integer.class, produtoInativo.empresaId())).isZero();
        assertThat(estoque(produtoInativo)).isEqualByComparingTo("10.00");

        Map<String,Object> payload = corpo("ENTREGA", insumo.produtoId(), null, null, null, 1, LocalDate.now());
        List<Map<String,Object>> itens = new ArrayList<>((List<Map<String,Object>>) payload.get("itens"));
        itens.add(Map.of("produtoId", Long.MAX_VALUE, "quantidade", 1));
        payload.put("itens", itens);
        MvcResult rollback = criar(insumo.empresaId(), insumo.token(), payload);
        assertThat(rollback.getResponse().getStatus()).isEqualTo(404);
        assertThat(jdbc.queryForObject("select count(*) from entregas_materiais where empresa_id=?", Integer.class, insumo.empresaId())).isZero();
        assertThat(jdbc.queryForObject("select count(*) from movimentacoes_estoque where empresa_id=?", Integer.class, insumo.empresaId())).isZero();
        assertThat(estoque(insumo)).isEqualByComparingTo("10.00");
    }

    @Test
    void serializaEntregasConcorrentesDaMesmaLinhaDaOs() throws Exception {
        Fixture f = fixture("INSUMO", 3, 10);
        String payload = json.writeValueAsString(corpo("ENTREGA", f.produtoId(), f.itemOsId(), f.ordemId(), null, 2, LocalDate.now()));
        CountDownLatch inicio = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> primeira = executor.submit(() -> enviarConcorrente(f, payload, inicio));
            Future<Integer> segunda = executor.submit(() -> enviarConcorrente(f, payload, inicio));
            inicio.countDown();
            List<Integer> resultados = List.of(primeira.get(20, TimeUnit.SECONDS), segunda.get(20, TimeUnit.SECONDS));
            assertThat(resultados).containsExactlyInAnyOrder(201, 422);
            assertThat(jdbc.queryForObject("select count(*) from entregas_materiais where empresa_id=?", Integer.class, f.empresaId())).isEqualTo(1);
            assertThat(estoque(f)).isEqualByComparingTo("8.00");
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void rejeitaEstoqueInsuficienteSemCriarDocumentoOuMovimento() throws Exception {
        Fixture f = fixture("INSUMO", 5, 2);
        MvcResult tentativa = criar(f.empresaId(), f.token(), corpo("ENTREGA", f.produtoId(), f.itemOsId(), f.ordemId(), null, 3, LocalDate.now()));
        assertThat(tentativa.getResponse().getStatus()).isEqualTo(422);
        assertThat(estoque(f)).isEqualByComparingTo("2.00");
        assertThat(jdbc.queryForObject("select count(*) from entregas_materiais where empresa_id=?", Integer.class, f.empresaId())).isZero();
        assertThat(movimentos(f, "SAIDA")).isZero();
    }

    @Test
    void validaResponsaveisEQuantidadeSemPersistirOperacaoInvalida() throws Exception {
        Fixture f = fixture("INSUMO", 5, 10);
        List<Map<String,Object>> payloads = new ArrayList<>();
        payloads.add(corpo("ENTREGA", f.produtoId(), f.itemOsId(), f.ordemId(), null, 0, LocalDate.now()));
        Map<String,Object> semResponsavel = corpo("ENTREGA", f.produtoId(), f.itemOsId(), f.ordemId(), null, 1, LocalDate.now());
        semResponsavel.put("recebidoPor", "  "); payloads.add(semResponsavel);
        Map<String,Object> responsavelLongo = corpo("ENTREGA", f.produtoId(), f.itemOsId(), f.ordemId(), null, 1, LocalDate.now());
        responsavelLongo.put("entreguePor", "x".repeat(161)); payloads.add(responsavelLongo);
        Map<String,Object> dataMalformada = corpo("ENTREGA", f.produtoId(), f.itemOsId(), f.ordemId(), null, 1, LocalDate.now());
        dataMalformada.put("data", "03/12/2026"); payloads.add(dataMalformada);
        for (Map<String,Object> payload : payloads) assertThat(criar(f.empresaId(), f.token(), payload).getResponse().getStatus()).isEqualTo(422);
        assertThat(estoque(f)).isEqualByComparingTo("10.00");
        assertThat(jdbc.queryForObject("select count(*) from entregas_materiais where empresa_id=?", Integer.class, f.empresaId())).isZero();
        assertThat(movimentos(f, "SAIDA")).isZero();
    }

    @Test
    void permissaoDeVisualizacaoNaoAutorizaRegistrarOperacao() throws Exception {
        long empresa = comAssinaturaAtiva(jdbc, TestDataBuilder.criarEmpresaPersistida(jdbc));
        String email = "viewer-" + UUID.randomUUID() + "@qa.test";
        GrupoUsuario viewer = grupos.save(GrupoUsuario.builder().empresaId(empresa).descricao("VISOR_MATERIAIS").ativo(true).sistema(false).build());
        jdbc.update("update grupos_usuarios set perm_material_visualizar_entrega_materiais='S' where id=? and empresa_id=?", viewer.getId(), empresa);
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comNomeCompleto("Visualizador QA")
                .comEmail(email).comSenha(encoder.encode("senha123")).comGrupo(viewer).build());
        String token = login(empresa, email);

        mvc.perform(get("/v1/entregas-materiais").header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa))
                .andExpect(status().isOk());
        Map<String,Object> tentativa = Map.of("tipo", "ENTREGA", "entreguePor", "QA", "recebidoPor", "QA", "itens", List.of(Map.of("produtoId", 1, "quantidade", 1)));
        mvc.perform(post("/v1/entregas-materiais").header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(tentativa)))
                .andExpect(status().isForbidden());
    }

    private Fixture fixture(String tipoProduto, int quantidadeSolicitada, int quantidadeEstoque) throws Exception {
        long empresa = comAssinaturaAtiva(jdbc, TestDataBuilder.criarEmpresaPersistida(jdbc));
        String email = "entrega-" + UUID.randomUUID() + "@qa.test";
        GrupoUsuario admin = grupos.save(TestDataBuilder.umGrupoUsuario().comNome("ADMIN").comEmpresaId(empresa).build());
        var usuario = usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comNomeCompleto("Colaborador QA")
                .comEmail(email).comSenha(encoder.encode("senha123")).comGrupo(admin).build());
        String token = login(empresa, email);
        String sufixo = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        long produto = jdbc.queryForObject("""
                insert into produtos (empresa_id,codigo_interno,nome,preco_custo,preco_venda,tipo_produto,ativo)
                values (?,?,?,2,4,?,true) returning id
                """, Long.class, empresa, "QA-" + sufixo, "Material " + sufixo, tipoProduto);
        jdbc.update("insert into estoques (empresa_id,produto_id,quantidade_atual,status) values (?,?,?,'ATIVO')",
                empresa, produto, quantidadeEstoque);
        long ordem = jdbc.queryForObject("""
                insert into ordens_servico (empresa_id,numero_os,tipo_os,valor_total,data_cadastro)
                values (?,?, 'MANUTENCAO',0,current_timestamp) returning id
                """, Long.class, empresa, "OS" + sufixo);
        long itemOs = jdbc.queryForObject("""
                insert into itens_os_produtos (ordem_servico_id,produto_id,descricao,quantidade,valor_unitario,valor_total,valor_final,empresa_id)
                values (?,?,?, ?,2,2,2,?) returning id
                """, Long.class, ordem, produto, "Material " + sufixo, quantidadeSolicitada, empresa);
        return new Fixture(empresa, token, produto, ordem, itemOs);
    }

    private String login(long empresa, String email) throws Exception {
        MvcResult resposta = mvc.perform(post("/auth/login").header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(resposta.getResponse().getContentAsString()).path("accessToken").asText();
    }

    private MvcResult criar(long empresa, String token, Map<String,Object> body) throws Exception {
        return mvc.perform(post("/v1/entregas-materiais").header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))).andReturn();
    }

    private JsonNode dados(MvcResult resultado) throws Exception {
        JsonNode body = json.readTree(resultado.getResponse().getContentAsString());
        return body.has("data") ? body.get("data") : body;
    }

    private String textoPdf(byte[] pdf) throws Exception {
        PdfReader reader = new PdfReader(pdf);
        try { return new PdfTextExtractor(reader).getTextFromPage(1); }
        finally { reader.close(); }
    }

    private int enviarConcorrente(Fixture f, String payload, CountDownLatch inicio) throws Exception {
        inicio.await(10, TimeUnit.SECONDS);
        return mvc.perform(post("/v1/entregas-materiais").header("Authorization", "Bearer " + f.token())
                .header("X-Tenant-Id", f.empresaId()).contentType(MediaType.APPLICATION_JSON).content(payload))
                .andReturn().getResponse().getStatus();
    }

    private Map<String,Object> corpo(String tipo, long produto, Long itemOs, Long ordem, Long origem,
                                    Object quantidade, LocalDate data) {
        Map<String,Object> item = new HashMap<>();
        item.put("produtoId", produto);
        item.put("quantidade", quantidade);
        if (itemOs != null) item.put("itemOsId", itemOs);
        if (ordem != null) item.put("ordemServicoId", ordem);
        if (origem != null) item.put("itemOrigemId", origem);
        return new HashMap<>(Map.of("tipo", tipo, "data", data.toString(), "entreguePor", "Colaborador QA", "recebidoPor", "Recebedor QA", "itens", List.of(item)));
    }

    private BigDecimal estoque(Fixture f) {
        return jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?", BigDecimal.class,
                f.empresaId(), f.produtoId());
    }

    private int movimentos(Fixture f, String tipo) {
        return jdbc.queryForObject("select count(*) from movimentacoes_estoque where empresa_id=? and produto_id=? and tipo_movimentacao=?",
                Integer.class, f.empresaId(), f.produtoId(), tipo);
    }

    private record Fixture(long empresaId, String token, long produtoId, long ordemId, long itemOsId) {}
}
