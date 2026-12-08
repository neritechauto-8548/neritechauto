package com.neritech.saas.ordemservico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.empresa.service.StatusOSProvisioner;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class OrdemServicoTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;
    @Autowired StatusOSProvisioner statusOSProvisioner;

    @Test
    void provisionaStatusPadraoDeOrdemDeFormaIdempotentePorEmpresa() {
        long empresa = company("ST");

        statusOSProvisioner.provisionar(empresa);
        var codigos = jdbc.queryForList(
                "select codigo from status_os where empresa_id=? order by ordem_exibicao", String.class, empresa);
        assertThat(codigos).containsExactly("ABERTA", "DIAGNOSTICO", "AGUARDANDO_APROVACAO", "APROVADA",
                "EM_EXECUCAO", "AGUARDANDO_PECAS", "CONCLUIDA", "ENTREGUE", "CANCELADA", "PRONTO_RETIRADA");

        statusOSProvisioner.provisionar(empresa);
        assertThat(jdbc.queryForObject("select count(*) from status_os where empresa_id=?", Integer.class, empresa))
                .isEqualTo(10);
    }

    @Test
    void consultaEIndicadoresRespeitamEmpresaFiltrosEOrdensSemStatus() throws Exception {
        long empresa = company("PQ");
        long outra = company("PX");
        long id = os(empresa, cliente(empresa), null);
        long fora = os(outra, cliente(outra), null);
        jdbc.update("update ordens_servico set numero_os='QA-CONSULTA-71', data_abertura=timestamp '2026-11-01 08:00', valor_total=12.70 where id in (?,?)", id, fora);
        String token = "Bearer " + login(empresa, "qa-consulta-os@test.invalid");
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token)
                        .param("busca", "consulta-71").param("situacao", "ABERTA")
                        .param("de", "2026-11-01").param("ate", "2026-11-01").param("sort", "cliente,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(id))
                .andExpect(jsonPath("$.data.content[0].situacao").value("ABERTA"));
        mvc.perform(get("/v1/ordens-servico/consulta/indicadores").header("Authorization", token)
                        .param("de", "2026-11-01").param("ate", "2026-11-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].quantidade").value(1))
                .andExpect(jsonPath("$.data[0].valorTotal").value(12.70));
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token)
                        .param("de", "2026-11-02").param("ate", "2026-11-01"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token).param("sort", "campoInvalido,asc"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void ordemSemItensExportaCabecalhoRealEMantemHoraAoConsultar() throws Exception {
        long empresa = company("PD");
        String token = "Bearer " + login(empresa, "qa-pdf-os@test.invalid");
        var dados = Map.of("empresaId", empresa, "numeroOS", "OS-QA-PDF-01", "tipoOS", "MANUTENCAO",
                "clienteId", cliente(empresa), "valorTotal", 0, "dataAbertura", "2026-11-09T23:45:00");
        var criada = mvc.perform(post("/v1/ordens-servico").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dados)))
                .andExpect(status().isCreated()).andReturn();
        long id = json.readTree(criada.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token)
                        .param("de", "2026-11-09").param("ate", "2026-11-09"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content[0].id").value(id))
                .andExpect(jsonPath("$.data.content[0].entrada").value("2026-11-09T23:45:00"));
        var arquivo = mvc.perform(get("/v1/relatorios/os/{id}", id).header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF)).andReturn();
        var leitor = new PdfReader(arquivo.getResponse().getContentAsByteArray());
        try {
            String pagina = new PdfTextExtractor(leitor).getTextFromPage(1);
            assertThat(pagina).contains("OS-QA-PDF-01", "QA Ordem PD", "Cliente teste");
        } finally {
            leitor.close();
        }
    }

    @Test
    void etiquetaRespeitaEmpresaVersaoEPermissao() throws Exception {
        long empresa = company("EQ");
        long outra = company("EX");
        long ordem = os(empresa, cliente(empresa), null);
        long etiqueta = etiqueta(empresa);
        long etiquetaExterna = etiqueta(outra);
        int versao = jdbc.queryForObject("select versao from ordens_servico where id=?", Integer.class, ordem);
        String token = "Bearer " + login(empresa, "qa-etiqueta-os@test.invalid");
        String semPermissao = "Bearer " + loginWithoutCapability(empresa, "qa-etiqueta-leitor@test.invalid");
        var corpo = json.writeValueAsString(Map.of("etiquetaId", etiqueta, "versao", versao));
        mvc.perform(put("/v1/ordens-servico/{id}/etiqueta", ordem).header("Authorization", semPermissao)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/ordens-servico/{id}/etiqueta", ordem).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("etiquetaId", etiquetaExterna, "versao", versao))))
                .andExpect(status().isNotFound());
        mvc.perform(put("/v1/ordens-servico/{id}/etiqueta", ordem).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isNoContent());
        mvc.perform(get("/v1/ordens-servico/consulta").header("Authorization", token)
                        .param("etiquetaId", String.valueOf(etiqueta)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content[0].etiqueta").value("Revisar"));
        mvc.perform(put("/v1/ordens-servico/{id}/etiqueta", ordem).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isConflict());
    }

    @Test
    void vendasDiretasFiltraPorTenantPeriodoClienteESituacaoEConfirmaTituloPersistido() throws Exception {
        long empresa = company("VDL");
        long outraEmpresa = company("VDO");
        long clienteEmpresa = cliente(empresa);
        long clienteOutraEmpresa = cliente(outraEmpresa);
        long vendaComTitulo = venda(empresa, clienteEmpresa, "VD-QA-LISTA-01", "ABERTA", "2026-11-15 11:30:00");
        long vendaSemTitulo = venda(empresa, clienteEmpresa, "VD-QA-LISTA-02", "CANCELADA", "2026-11-16 09:10:00");
        long vendaExterna = venda(outraEmpresa, clienteOutraEmpresa, "VD-QA-LISTA-03", "ABERTA", "2026-11-15 11:30:00");
        for (int i = 0; i < 25; i++) {
            venda(empresa, clienteEmpresa, "VD-QA-MASS-" + i, "AUTORIZADA", "2026-11-18 11:30:00");
        }
        os(empresa, clienteEmpresa, null);
        jdbc.update("""
                insert into fin_contas_receber
                    (empresa_id, numero_titulo, data_emissao, data_vencimento, valor_nominal, valor_pendente, descricao, tipo_titulo)
                values (?, 'VD-QA-LISTA-01', date '2026-11-15', date '2026-11-15', 15.00, 15.00,
                    'Venda direta VD-QA-LISTA-01', 'VENDA_BALCAO')
                """, empresa);

        String token = "Bearer " + login(empresa, "qa-venda-lista@test.invalid");
        String semPermissao = "Bearer " + loginWithoutCapability(empresa, "qa-venda-lista-leitor@test.invalid");
        mvc.perform(get("/v1/ordens-servico/venda-balcao/empresa/{empresaId}", empresa)
                        .header("Authorization", token)
                        .param("busca", "qa-lista-01")
                        .param("situacao", "ABERTA")
                        .param("de", "2026-11-15")
                        .param("ate", "2026-11-15"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(vendaComTitulo))
                .andExpect(jsonPath("$.data.content[0].numeroOS").value("VD-QA-LISTA-01"))
                .andExpect(jsonPath("$.data.content[0].financeiro").value(true));

        mvc.perform(get("/v1/ordens-servico/venda-balcao/empresa/{empresaId}", empresa)
                        .header("Authorization", token).param("situacao", "CANCELADA")
                        .param("de", "2026-11-16").param("ate", "2026-11-16"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(vendaSemTitulo))
                .andExpect(jsonPath("$.data.content[0].financeiro").value(false));

        mvc.perform(get("/v1/ordens-servico/venda-balcao/empresa/{empresaId}", empresa)
                        .header("Authorization", token).param("busca", "Cliente teste").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(27))
                .andExpect(jsonPath("$.data.totalPages").value(27))
                .andExpect(jsonPath("$.data.content.length()").value(1));

        mvc.perform(get("/v1/ordens-servico/venda-balcao/empresa/{empresaId}", empresa)
                        .header("Authorization", token).param("busca", "VD-QA-LISTA-03"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(get("/v1/ordens-servico/venda-balcao/empresa/{empresaId}", outraEmpresa)
                        .header("Authorization", token))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/ordens-servico/venda-balcao/empresa/{empresaId}", empresa)
                        .header("Authorization", semPermissao))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/ordens-servico/venda-balcao/empresa/{empresaId}/indicadores", empresa)
                        .header("Authorization", semPermissao))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/ordens-servico/venda-balcao/{id}", vendaExterna)
                        .header("Authorization", token))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/ordens-servico/venda-balcao/empresa/{empresaId}/indicadores", empresa)
                        .header("Authorization", token).param("de", "2026-11-18").param("ate", "2026-11-18"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].situacaoVenda").value("AUTORIZADA"))
                .andExpect(jsonPath("$.data[0].quantidade").value(25))
                .andExpect(jsonPath("$.data[0].valorTotal").value(375.00));
    }

    @Test
    void comprovantesERelatorioPdfDaVendaDiretaRespeitamTenantPermissaoEConteudoPersistido() throws Exception {
        long empresa = company("VDP");
        long outraEmpresa = company("VDE");
        long clienteId = cliente(empresa);
        long produtoId = produtoVenda(empresa);
        long vendaId = venda(empresa, clienteId, "VD-QA-PDF-01", "AUTORIZADA", "2026-12-03 10:15:00");
        jdbc.update("update ordens_servico set valor_produtos=15.00, valor_desconto=0.00, data_aprovacao_cliente=now(), data_cadastro=now() where id=?", vendaId);
        jdbc.update("""
                insert into itens_os_produtos
                    (ordem_servico_id, produto_id, descricao, quantidade, valor_unitario, valor_total, valor_final, empresa_id)
                values (?, ?, 'Produto comprovante QA', 1, 15.00, 15.00, 15.00, ?)
                """, vendaId, produtoId, empresa);

        String token = "Bearer " + login(empresa, "qa-venda-pdf@test.invalid");
        String semPermissao = "Bearer " + loginWithoutCapability(empresa, "qa-venda-pdf-leitor@test.invalid");
        String outraEmpresaToken = "Bearer " + login(outraEmpresa, "qa-venda-pdf-outra@test.invalid");

        for (String formato : java.util.List.of("a4", "bobina", "termo-lgpd")) {
            var resposta = mvc.perform(get("/v1/relatorios/venda-direta/{id}/{formato}", vendaId, formato)
                            .header("Authorization", token))
                    .andExpect(status().isOk())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF))
                    .andReturn();
            String texto = extrairTextoPdf(resposta.getResponse().getContentAsByteArray());
            assertThat(texto).contains("Cliente teste");
            if (formato.equals("termo-lgpd")) {
                assertThat(texto).contains("VD-QA-PDF-01", "Termo de Consentimento");
            } else {
                assertThat(texto).contains("VD-QA-PDF-01");
                assertThat(texto).contains("Produto comprovante QA");
                assertThat(texto).matches("(?s).*15[,.]00.*");
            }
        }

        mvc.perform(get("/v1/relatorios/venda-direta/{id}/a4", vendaId)
                        .header("Authorization", semPermissao))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/relatorios/venda-direta/{id}/a4", vendaId)
                        .header("Authorization", outraEmpresaToken))
                .andExpect(status().is4xxClientError());

        var relatorio = mvc.perform(get("/v1/relatorios/venda-direta/pdf")
                        .header("Authorization", token)
                        .param("dataInicio", java.time.LocalDate.now().toString())
                        .param("dataFim", java.time.LocalDate.now().toString())
                        .param("dataReferencia", "CRIACAO")
                        .param("modelo", "TOTAL_VENDA")
                        .param("situacoes", "AUTORIZADA"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PDF))
                .andReturn();
        assertThat(extrairTextoPdf(relatorio.getResponse().getContentAsByteArray()))
                .contains("VD-QA-PDF-01", "Cliente teste", "Produto comprovante QA", "R$ 15,00");
        mvc.perform(get("/v1/relatorios/venda-direta/pdf")
                        .header("Authorization", semPermissao)
                        .param("dataInicio", java.time.LocalDate.now().toString())
                        .param("dataFim", java.time.LocalDate.now().toString())
                        .param("situacoes", "AUTORIZADA"))
                .andExpect(status().isForbidden());
    }

    private String extrairTextoPdf(byte[] arquivo) throws Exception {
        var leitor = new PdfReader(arquivo);
        try {
            StringBuilder texto = new StringBuilder();
            for (int pagina = 1; pagina <= leitor.getNumberOfPages(); pagina++) {
                texto.append(new PdfTextExtractor(leitor).getTextFromPage(pagina)).append('\n');
            }
            return texto.toString();
        } finally {
            leitor.close();
        }
    }

    @Test
    void vendaDiretaEditaCalculaAutorizaBaixaGeraTituloEEstornaUmaVez() throws Exception {
        long empresa = company("VDT");
        long clienteId = cliente(empresa);
        long vendedorId = funcionarioVenda(empresa);
        long produtoId = produtoVenda(empresa);
        jdbc.update("insert into estoques (empresa_id,produto_id,quantidade_atual,status) values (?,?,5,'ATIVO')",
                empresa, produtoId);
        String token = "Bearer " + login(empresa, "qa-venda-ciclo@test.invalid");

        var ordem = new java.util.HashMap<String, Object>();
        ordem.put("empresaId", empresa);
        ordem.put("numeroOS", "RASCUNHO");
        ordem.put("clienteId", clienteId);
        ordem.put("tipoOS", "VENDA_PRODUTO");
        ordem.put("consultorResponsavelId", vendedorId);
        ordem.put("valorTotal", new BigDecimal("999.00"));
        ordem.put("valorProdutos", new BigDecimal("999.00"));
        ordem.put("aprovadoCliente", false);
        var item = new java.util.HashMap<String, Object>();
        item.put("produtoId", produtoId);
        item.put("descricao", "descrição enviada pelo cliente");
        item.put("quantidade", new BigDecimal("2.00"));
        item.put("valorUnitario", new BigDecimal("10.00"));
        item.put("valorTotal", new BigDecimal("999.00"));
        item.put("descontoPercentual", new BigDecimal("10.00"));
        item.put("descontoValor", new BigDecimal("2.00"));
        item.put("valorFinal", new BigDecimal("999.00"));
        var corpo = new java.util.HashMap<String, Object>();
        corpo.put("ordemServico", ordem);
        corpo.put("produtos", java.util.List.of(item));

        int quantidadeInicial = jdbc.queryForObject(
                "select count(*) from ordens_servico where empresa_id=? and tipo_os='VENDA_PRODUTO'", Integer.class, empresa);
        String semPermissao = "Bearer " + loginWithoutCapability(empresa, "qa-venda-ciclo-leitor@test.invalid");
        mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", semPermissao).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isForbidden());

        long outraEmpresa = company("VDX");
        long clienteExterno = cliente(outraEmpresa);
        long produtoExterno = produtoVenda(outraEmpresa);
        long vendedorExterno = funcionarioVenda(outraEmpresa);
        ordem.put("clienteId", clienteExterno);
        mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isNotFound());
        ordem.put("clienteId", clienteId);
        ordem.put("consultorResponsavelId", vendedorExterno);
        mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isUnprocessableEntity());
        ordem.put("consultorResponsavelId", vendedorId);
        item.put("produtoId", produtoExterno);
        mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isNotFound());
        item.put("produtoId", produtoId);
        item.put("quantidade", BigDecimal.ZERO);
        mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject(
                "select count(*) from ordens_servico where empresa_id=? and tipo_os='VENDA_PRODUTO'", Integer.class, empresa))
                .isEqualTo(quantidadeInicial);
        item.put("quantidade", new BigDecimal("2.00"));

        String criarSemAlteracaoPreco = "Bearer " + loginWithPermissions(empresa,
                "qa-venda-preco-limitado@test.invalid", "perm_venda_criar_nova_venda", "perm_venda_visualizar_vendas");
        item.put("valorUnitario", new BigDecimal("11.00"));
        item.put("valorTotal", new BigDecimal("22.00"));
        item.put("descontoPercentual", BigDecimal.ZERO);
        item.put("descontoValor", BigDecimal.ZERO);
        item.put("valorFinal", new BigDecimal("22.00"));
        mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", criarSemAlteracaoPreco).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isForbidden());

        item.put("valorUnitario", new BigDecimal("10.00"));
        item.put("valorTotal", new BigDecimal("20.00"));
        item.put("descontoPercentual", new BigDecimal("10.00"));
        item.put("descontoValor", new BigDecimal("2.00"));
        item.put("valorFinal", new BigDecimal("18.00"));
        mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", criarSemAlteracaoPreco).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isForbidden());

        String criarComPrecoSemMargem = "Bearer " + loginWithPermissions(empresa,
                "qa-venda-margem-limitada@test.invalid", "perm_venda_criar_nova_venda",
                "perm_venda_visualizar_vendas", "perm_venda_alterar_valor_venda_item");
        item.put("valorUnitario", new BigDecimal("4.00"));
        item.put("valorTotal", new BigDecimal("8.00"));
        item.put("descontoPercentual", BigDecimal.ZERO);
        item.put("descontoValor", BigDecimal.ZERO);
        item.put("valorFinal", new BigDecimal("8.00"));
        mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", criarComPrecoSemMargem).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isForbidden());

        item.put("valorUnitario", new BigDecimal("10.00"));
        item.put("valorTotal", new BigDecimal("20.00"));
        item.put("descontoPercentual", BigDecimal.ZERO);
        item.put("descontoValor", BigDecimal.ZERO);
        item.put("valorFinal", new BigDecimal("20.00"));
        ordem.put("clienteId", null);
        var vendaSemCliente = mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", criarSemAlteracaoPreco).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.valorTotal").value(20.00))
                .andReturn();
        long vendaSemClienteId = json.readTree(vendaSemCliente.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(jdbc.queryForObject("select cliente_id from ordens_servico where id=?", Long.class, vendaSemClienteId))
                .isNull();
        mvc.perform(get("/v1/ordens-servico/venda-balcao/{id}", vendaSemClienteId)
                        .header("Authorization", criarSemAlteracaoPreco))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.produtos[0].valorFinal").value(20.00));
        ordem.put("clienteId", clienteId);
        item.put("descontoPercentual", new BigDecimal("10.00"));
        item.put("descontoValor", new BigDecimal("2.00"));
        item.put("valorFinal", new BigDecimal("18.00"));

        var respostaCriacao = mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.situacaoVenda").value("ABERTA"))
                .andExpect(jsonPath("$.data.valorTotal").value(18.00))
                .andReturn();
        long vendaId = json.readTree(respostaCriacao.getResponse().getContentAsString()).path("data").path("id").asLong();
        String numeroVenda = json.readTree(respostaCriacao.getResponse().getContentAsString()).path("data").path("numeroOS").asText();
        mvc.perform(get("/v1/ordens-servico/venda-balcao/{id}", vendaId)
                        .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.situacaoVenda").value("ABERTA"))
                .andExpect(jsonPath("$.data.produtos[0].quantidade").value(2.00))
                .andExpect(jsonPath("$.data.valorTotal").value(18.00));
        mvc.perform(get("/v1/ordens-servico/venda-balcao/{id}", vendaId)
                        .header("Authorization", semPermissao))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/ordens-servico/venda-balcao/{id}", vendaId)
                        .header("Authorization", semPermissao).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/autorizar", vendaId)
                        .header("Authorization", semPermissao))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/cancelar", vendaId)
                        .header("Authorization", semPermissao))
                .andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("select descricao from itens_os_produtos where ordem_servico_id=?", String.class, vendaId))
                .isEqualTo("Produto Venda QA");
        assertThat(jdbc.queryForObject("select valor_total from itens_os_produtos where ordem_servico_id=?", BigDecimal.class, vendaId))
                .isEqualByComparingTo("20.00");
        assertThat(jdbc.queryForObject("select valor_final from itens_os_produtos where ordem_servico_id=?", BigDecimal.class, vendaId))
                .isEqualByComparingTo("18.00");

        item.put("quantidade", new BigDecimal("1.00"));
        item.put("valorTotal", new BigDecimal("0.00"));
        item.put("descontoValor", new BigDecimal("1.00"));
        item.put("valorFinal", new BigDecimal("0.00"));
        corpo.put("produtos", java.util.List.of(item));
        mvc.perform(put("/v1/ordens-servico/venda-balcao/{id}", vendaId)
                        .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.valorTotal").value(9.00));

        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/autorizar", vendaId)
                        .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.situacaoVenda").value("AUTORIZADA"));
        assertThat(jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produtoId)).isEqualByComparingTo("4.00");
        assertThat(jdbc.queryForObject("select count(*) from movimentacoes_estoque where documento_tipo='VENDA_DIRETA' and documento_id=? and tipo_movimentacao='SAIDA'",
                Integer.class, vendaId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select valor_nominal from fin_contas_receber where empresa_id=? and numero_titulo=?",
                BigDecimal.class, empresa, numeroVenda)).isEqualByComparingTo("9.00");
        assertThat(jdbc.queryForObject("select status from fin_contas_receber where empresa_id=? and numero_titulo=?",
                String.class, empresa, numeroVenda)).isEqualTo("ABERTO");
        mvc.perform(get("/v1/financeiro/contas-receber").header("Authorization", token)
                        .param("termo", numeroVenda).param("page", "0").param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].numeroTitulo").value(numeroVenda))
                .andExpect(jsonPath("$.data.content[0].valorOriginal").value(9.00))
                .andExpect(jsonPath("$.data.content[0].saldoDevedor").value(9.00));
        String somentePDV = "Bearer " + loginWithPermissions(empresa, "qa-venda-sem-financeiro@test.invalid",
                "perm_venda_visualizar_vendas");
        mvc.perform(get("/v1/financeiro/contas-receber").header("Authorization", somentePDV)
                        .param("termo", numeroVenda))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/financeiro/contas-receber").header("Authorization", token)
                        .param("empresaId", String.valueOf(outraEmpresa)).param("termo", numeroVenda))
                .andExpect(status().isForbidden());

        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/autorizar", vendaId)
                        .header("Authorization", token))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produtoId)).isEqualByComparingTo("4.00");

        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/cancelar", vendaId)
                        .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.situacaoVenda").value("CANCELADA"));
        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/cancelar", vendaId)
                        .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.situacaoVenda").value("CANCELADA"));
        assertThat(jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produtoId)).isEqualByComparingTo("5.00");
        assertThat(jdbc.queryForObject("select count(*) from movimentacoes_estoque where documento_tipo='ESTORNO_VENDA' and documento_id=? and tipo_movimentacao='ENTRADA'",
                Integer.class, vendaId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select status from fin_contas_receber where empresa_id=? and numero_titulo=?",
                String.class, empresa, numeroVenda)).isEqualTo("CANCELADO");

        item.put("quantidade", new BigDecimal("6.00"));
        item.put("valorTotal", new BigDecimal("60.00"));
        item.put("descontoValor", new BigDecimal("6.00"));
        item.put("valorFinal", new BigDecimal("54.00"));
        corpo.put("produtos", java.util.List.of(item));
        var respostaEstoqueInsuficiente = mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isCreated()).andReturn();
        long vendaSemSaldo = json.readTree(respostaEstoqueInsuficiente.getResponse().getContentAsString())
                .path("data").path("id").asLong();
        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/autorizar", vendaSemSaldo)
                        .header("Authorization", token))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select situacao_venda from ordens_servico where id=?", String.class, vendaSemSaldo))
                .isEqualTo("ABERTA");
        assertThat(jdbc.queryForObject("select count(*) from fin_contas_receber where numero_titulo=(select numero_os from ordens_servico where id=?)",
                Integer.class, vendaSemSaldo)).isZero();
        assertThat(jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produtoId)).isEqualByComparingTo("5.00");
        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/cancelar", vendaSemSaldo)
                        .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.situacaoVenda").value("CANCELADA"));
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where id=?", Integer.class, vendaSemSaldo))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from itens_os_produtos where ordem_servico_id=?", Integer.class, vendaSemSaldo))
                .isEqualTo(1);

        item.put("quantidade", new BigDecimal("1.00"));
        item.put("valorTotal", new BigDecimal("10.00"));
        item.put("descontoValor", new BigDecimal("1.00"));
        item.put("valorFinal", new BigDecimal("9.00"));
        corpo.put("produtos", java.util.List.of(item));
        var respostaVendaParcial = mvc.perform(post("/v1/ordens-servico/venda-balcao")
                        .header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(corpo)))
                .andExpect(status().isCreated()).andReturn();
        long vendaComPagamento = json.readTree(respostaVendaParcial.getResponse().getContentAsString())
                .path("data").path("id").asLong();
        String numeroVendaParcial = json.readTree(respostaVendaParcial.getResponse().getContentAsString())
                .path("data").path("numeroOS").asText();
        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/autorizar", vendaComPagamento)
                        .header("Authorization", token))
                .andExpect(status().isOk());
        jdbc.update("update fin_contas_receber set status='PARCIALMENTE_PAGO', valor_pago=1, valor_pendente=8 where empresa_id=? and numero_titulo=?",
                empresa, numeroVendaParcial);
        mvc.perform(post("/v1/ordens-servico/venda-balcao/{id}/cancelar", vendaComPagamento)
                        .header("Authorization", token))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("select situacao_venda from ordens_servico where id=?", String.class, vendaComPagamento))
                .isEqualTo("AUTORIZADA");
        assertThat(jdbc.queryForObject("select quantidade_atual from estoques where empresa_id=? and produto_id=?",
                BigDecimal.class, empresa, produtoId)).isEqualByComparingTo("4.00");
        assertThat(jdbc.queryForObject("select count(*) from movimentacoes_estoque where documento_tipo='ESTORNO_VENDA' and documento_id=?",
                Integer.class, vendaComPagamento)).isZero();
    }

    private long etiqueta(long empresa) {
        return jdbc.queryForObject("""
                insert into etiquetas_ordem_servico (empresa_id, descricao, cor)
                values (?, 'Revisar', '#173b7e') returning id
                """, Long.class, empresa);
    }

    @Test
    void importacaoEhAtomicaERecusaNumeroRepetido() throws Exception {
        long empresa = company("IM");
        long cliente = cliente(empresa);
        String token = "Bearer " + login(empresa, "qa-importacao-os@test.invalid");
        String registro = payload(empresa, cliente, null, "IMP-001");
        mvc.perform(post("/v1/ordens-servico/importacao").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ordens\":[" + registro + "," + registro + "]}"))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id=? and numero_os='IMP-001'",
                Integer.class, empresa)).isZero();
        mvc.perform(post("/v1/ordens-servico/importacao").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ordens\":[" + registro + "]}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.ordens[0].numeroOS").value("IMP-001"));
    }

    @Test
    void autorizaRegistraMeioDataEImpedeExclusao() throws Exception {
        long empresa = company("AU");
        long id = os(empresa, cliente(empresa), null);
        int versao = jdbc.queryForObject("select versao from ordens_servico where id=?", Integer.class, id);
        String token = "Bearer " + login(empresa, "qa-autorizacao-os@test.invalid");
        mvc.perform(post("/v1/ordens-servico/{id}/autorizacao", id).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("metodo", "PRESENCIAL", "versao", versao))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.aprovadoCliente").value(true))
                .andExpect(jsonPath("$.data.dataAprovacaoCliente").isNotEmpty());
        mvc.perform(delete("/v1/ordens-servico/{id}", id).header("Authorization", token))
                .andExpect(status().isConflict());
    }

    @Test
    void itemCalculaValorNoServidorEFechamentoBloqueiaMudanca() throws Exception {
        long empresa = company("IT");
        long id = os(empresa, cliente(empresa), null);
        long statusFinal = criarStatus(empresa, "FINALIZADA", true);
        String token = "Bearer " + login(empresa, "qa-itens-os@test.invalid");
        String item = json.writeValueAsString(Map.of("ordemServicoId", id, "descricao", "Mão de obra",
                "quantidade", 2, "valorUnitario", 10, "valorTotal", 1, "valorFinal", 1, "descontoPercentual", 10));
        var resposta = mvc.perform(post("/v1/itens-os-servicos").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(item))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.valorFinal").value(18)).andReturn();
        long itemId = json.readTree(resposta.getResponse().getContentAsString()).path("data").path("id").asLong();
        assertThat(jdbc.queryForObject("select valor_total from ordens_servico where id=?", BigDecimal.class, id))
                .isEqualByComparingTo("18.00");
        int versao = jdbc.queryForObject("select versao from ordens_servico where id=?", Integer.class, id);
        mvc.perform(put("/v1/ordens-servico/{id}/status", id).header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("statusId", statusFinal, "versao", versao))))
                .andExpect(status().isOk());
        mvc.perform(delete("/v1/itens-os-servicos/{id}", itemId).header("Authorization", token))
                .andExpect(status().isConflict());
    }

    @Test
    void aberturaComAtividadeValidaResponsavelDatasEVinculo() throws Exception {
        long empresa = company("AB");
        long outra = company("OU");
        long cliente = cliente(empresa);
        long veiculo = veiculo(empresa, cliente);
        long responsavel = funcionario(empresa, "ATIVO");
        long inativo = funcionario(empresa, "INATIVO");
        long externo = funcionario(outra, "ATIVO");
        long aberta = criarStatus(empresa, "ABERTA", false);
        long finalizada = criarStatus(empresa, "FINALIZADA", true);
        String token = "Bearer " + login(empresa, "qa-abertura-os@test.invalid");
        mvc.perform(get("/v1/ordens-servico/abertura/opcoes").header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.responsaveis.length()").value(1))
                .andExpect(jsonPath("$.data.responsaveis[0].id").value(responsavel));

        var dados = new java.util.HashMap<String, Object>();
        dados.put("empresaId", empresa);
        dados.put("numeroOS", "OS-ATIVIDADE-QA");
        dados.put("clienteId", cliente);
        dados.put("veiculoId", veiculo);
        dados.put("statusId", aberta);
        dados.put("tipoOS", "MANUTENCAO");
        dados.put("valorTotal", 0);
        dados.put("dataAbertura", "2026-10-01T08:30:00");
        dados.put("dataPromessa", "2026-10-01T10:45:00");
        dados.put("quilometragemEntrada", 0);
        dados.put("nivelCombustivelEntrada", "MEIO");
        var abertura = Map.of("ordem", dados, "gerarAtividade", true);
        for (long id : new long[] { inativo, externo }) {
            dados.put("consultorResponsavelId", id);
            mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                    .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(abertura)))
                    .andExpect(status().isUnprocessableEntity());
        }
        dados.put("consultorResponsavelId", responsavel);
        dados.put("dataPromessa", "2026-10-01T07:00:00");
        mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(abertura)))
                .andExpect(status().isUnprocessableEntity());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id=?", Integer.class, empresa)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=?", Integer.class, empresa)).isZero();
        dados.put("dataPromessa", "2026-10-01T10:45:00");
        String corpo = json.writeValueAsString(abertura);
        var criada = mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(corpo)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.nivelCombustivelEntrada").value("MEIO"))
                .andExpect(jsonPath("$.data.consultorResponsavelId").value(responsavel)).andReturn();
        long osId = json.readTree(criada.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(corpo)).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("""
                select count(*) from patio_atividades where empresa_id=? and ordem_servico_id=?
                    and orcamentista_id=? and data_entrada=timestamp '2026-10-01 08:30'
                """, Integer.class, empresa, osId, responsavel)).isEqualTo(1);

        dados.remove("veiculoId");
        dados.remove("dataPromessa");
        dados.put("numeroOS", "OS-SEM-VEICULO-QA");
        mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(
                        Map.of("ordem", dados, "gerarAtividade", false))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.veiculoId").doesNotExist());
        dados.put("numeroOS", "OS-STATUS-INVALIDO");
        dados.put("statusId", finalizada);
        mvc.perform(post("/v1/ordens-servico/abertura").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(
                        Map.of("ordem", dados, "gerarAtividade", false))))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void conclusaoRepetidaNaoDuplicaFaturaNemReabreOrdem() throws Exception {
        long empresa = company("FE");
        long cliente = cliente(empresa);
        long aberta = criarStatus(empresa, "ABERTA", false);
        long finalizada = criarStatus(empresa, "FINALIZADA", true);
        long id = os(empresa, cliente, null);
        jdbc.update("update ordens_servico set status_id=? where id=?", aberta, id);
        String numero = jdbc.queryForObject("select numero_os from ordens_servico where id=?", String.class, id);
        String token = "Bearer " + login(empresa, "qa-fechamento-os@test.invalid");
        var dados = new java.util.HashMap<>(Map.of("empresaId", empresa, "numeroOS", numero,
                "statusId", finalizada, "tipoOS", "MANUTENCAO", "valorTotal", 10));
        for (int i = 0; i < 2; i++) {
            mvc.perform(put("/v1/ordens-servico/{id}", id).header("Authorization", token)
                    .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dados)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.statusId").value(finalizada));
        }
        dados.put("statusId", aberta);
        mvc.perform(put("/v1/ordens-servico/{id}", id).header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(dados)))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from fin_faturas where empresa_id=? and ordem_servico_id=?",
                Integer.class, empresa, id)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select data_fechamento is not null from ordens_servico where id=?",
                Boolean.class, id)).isTrue();
        mvc.perform(delete("/v1/ordens-servico/{id}", id).header("Authorization", token))
                .andExpect(status().isConflict());
    }

    private long funcionario(long empresa, String status) {
        return jdbc.queryForObject("""
                insert into funcionarios (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Orçamentista de teste',current_date,?,now(),0) returning id
                """, Long.class, empresa, "OS-" + status, status);
    }

    private long funcionarioVenda(long empresa) {
        return jdbc.queryForObject("""
                insert into funcionarios (empresa_id,matricula,nome_completo,data_admissao,status,data_cadastro,versao)
                values (?,?,'Vendedor Venda QA',current_date,'ATIVO',now(),0) returning id
                """, Long.class, empresa, "VD-" + Long.toString(System.nanoTime(), 36));
    }

    private long produtoVenda(long empresa) {
        return jdbc.queryForObject("""
                insert into produtos (empresa_id,codigo_interno,nome,preco_custo,preco_venda,tipo_produto,ativo,data_cadastro,versao)
                values (?,?, 'Produto Venda QA', 5.00, 10.00, 'PECA', true, now(), 0) returning id
                """, Long.class, empresa, "VD-" + Long.toString(System.nanoTime(), 36));
    }

    private long criarStatus(long empresa, String codigo, boolean finaliza) {
        return jdbc.queryForObject("""
                insert into status_os (empresa_id,nome,codigo,finaliza_os,ativo)
                values (?,?,?,?,true) returning id
                """, Long.class, empresa, codigo, codigo, finaliza);
    }

    @Test
    void jwtDaEmpresaAIsolaLeituraEdicaoExclusaoEReferencias() throws Exception {
        long a = company("A");
        long b = company("B");
        long clienteA = cliente(a);
        long outroClienteA = cliente(a);
        long clienteB = cliente(b);
        long veiculoA = veiculo(a, clienteA);
        long veiculoB = veiculo(b, clienteB);
        long osB = os(b, clienteB, veiculoB);
        long osA = os(a, clienteA, null);
        long itemB = jdbc.queryForObject("insert into itens_os_servicos (ordem_servico_id, valor_unitario, valor_total, valor_final, data_cadastro) values (?, 10, 10, 10, now()) returning id", Long.class, osB);
        String tokenA = login(a, "a-os@test.invalid");
        String tokenB = login(b, "b-os@test.invalid");
        String viewer = loginWithoutCapability(a, "viewer-os@test.invalid");

        mvc.perform(get("/v1/ordens-servico/{id}", osA).header("Authorization", "Bearer " + viewer))
                .andExpect(status().isForbidden());
        mvc.perform(get("/v1/ordens-servico/empresa/{id}", b).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(b, clienteB, veiculoB, "BAD-TENANT")))
                .andExpect(status().isForbidden());

        mvc.perform(get("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/public/ordem-servico/{id}", osB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/public/ordem-servico/{id}", osB))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, clienteA, null, "CROSS")))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/itens-os-servicos/{id}", itemB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/v1/itens-os-servicos/{id}", itemB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
        mvc.perform(get("/v1/ordens-servico/cliente/{id}", clienteB).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, clienteB, veiculoB, "BAD-CREATE")))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, clienteA, veiculoB, "BAD-VEHICLE")))
                .andExpect(status().isNotFound());
        mvc.perform(post("/v1/ordens-servico").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, outroClienteA, veiculoA, "BAD-VEHICLE-CLIENT")))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where empresa_id=? and numero_os=?", Integer.class,
                a, "BAD-VEHICLE-CLIENT")).isZero();
        mvc.perform(put("/v1/ordens-servico/{id}", osA).header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(payload(a, clienteB, veiculoB, "BAD-UPDATE")))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select numero_os from ordens_servico where id=?", String.class, osA)).isNotEqualTo("BAD-UPDATE");
        assertThat(jdbc.queryForObject("select numero_os from ordens_servico where id=?", String.class, osB)).isNotEqualTo("CROSS");

        mvc.perform(get("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(osB));
        mvc.perform(put("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenB)
                .contentType(MediaType.APPLICATION_JSON).content(payload(b, clienteB, veiculoB, "OWN-UPDATE")))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select numero_os from ordens_servico where id=?", String.class, osB)).isEqualTo("OWN-UPDATE");
        mvc.perform(delete("/v1/itens-os-servicos/{id}", itemB).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/v1/ordens-servico/{id}", osB).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from ordens_servico where id=?", Integer.class, osB)).isZero();
    }

    private long company(String suffix) {
        long id = jdbc.queryForObject("""
                insert into empresa (cnpj, nome_fantasia, ativo, data_cadastro) values (?,?,true,now()) returning id
                """, Long.class, suffix + Long.toString(System.nanoTime(), 36), "QA Ordem " + suffix);
        jdbc.update("""
                insert into assinaturas_empresas
                  (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status, subscription_ends_at)
                select ?, id, current_date, current_date + 30, 0, 'ATIVO', now() + interval '30 days'
                from planos_assinatura where nivel=3 and ativo
                """, id);
        return id;
    }
    private long cliente(long empresa) {
        return jdbc.queryForObject("insert into cliente (empresa_id, tipo_cliente, nome_completo, data_cadastro) values (?, 'PESSOA_FISICA', 'Cliente teste', now()) returning id", Long.class, empresa);
    }
    private long veiculo(long empresa, long cliente) {
        return jdbc.queryForObject("insert into veiculos (empresa_id, cliente_id, placa, data_cadastro) values (?, ?, ?, now()) returning id", Long.class,
                empresa, cliente, "T" + Long.toString(System.nanoTime(), 36).substring(0, 6));
    }
    private long os(long empresa, long cliente, Long veiculo) {
        return jdbc.queryForObject("insert into ordens_servico (empresa_id, numero_os, cliente_id, veiculo_id, tipo_os, valor_total, data_cadastro) values (?, ?, ?, ?, 'MANUTENCAO', 10, now()) returning id", Long.class,
                empresa, "OS-" + Long.toString(System.nanoTime(), 36), cliente, veiculo);
    }
    private long venda(long empresa, long cliente, String numero, String situacao, String dataAbertura) {
        return jdbc.queryForObject("""
                insert into ordens_servico
                    (empresa_id, numero_os, cliente_id, tipo_os, situacao_venda, valor_total, data_abertura, data_cadastro)
                values (?, ?, ?, 'VENDA_PRODUTO', ?, 15.00, ?::timestamp, now()) returning id
                """, Long.class, empresa, numero, cliente, situacao, dataAbertura);
    }
    private String login(long empresa, String email) throws Exception {
        return loginWithRole(empresa, email, "ADMIN");
    }
    private String loginWithoutCapability(long empresa, String email) throws Exception {
        return loginWithRole(empresa, email, "OS_SEM_PERMISSAO");
    }
    private String loginWithRole(long empresa, String email, String role) throws Exception {
        var admin = funcoes.save(TestDataBuilder.umGrupoUsuario().comNome(role).comEmpresaId(empresa).build());
        var usuario = TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode("senha123")).comGrupo(admin).build();
        usuario.setLogin(email.substring(0, email.indexOf('@')));
        usuarios.save(usuario);
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
    private String loginWithPermissions(long empresa, String email, String... permissoes) throws Exception {
        var grupo = funcoes.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresa)
                .comNome("QA_PDV_" + Long.toString(System.nanoTime(), 36)).naoSistema().build());
        String flags = java.util.Arrays.stream(permissoes).map(permissao -> {
            if (!permissao.matches("perm_venda_[a-z0-9_]+|perm_contas_receber_visualizar_contas_receber")) {
                throw new IllegalArgumentException("Permissão de teste inválida");
            }
            return permissao + "='S'";
        }).collect(java.util.stream.Collectors.joining(", "));
        if (!flags.isBlank()) {
            jdbc.update("update grupos_usuarios set " + flags + " where empresa_id=? and id=?", empresa, grupo.getId());
        }
        var usuario = TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode("senha123")).comGrupo(grupo).build();
        usuario.setLogin(email.substring(0, email.indexOf('@')));
        usuarios.save(usuario);
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
    private String payload(long empresa, long cliente, Long veiculo, String numero) throws Exception {
        Map<String, Object> body = new java.util.HashMap<>();
        body.put("empresaId", empresa);
        body.put("numeroOS", numero);
        body.put("clienteId", cliente);
        body.put("tipoOS", "MANUTENCAO");
        body.put("valorTotal", BigDecimal.TEN);
        if (veiculo != null) body.put("veiculoId", veiculo);
        return json.writeValueAsString(body);
    }
}
