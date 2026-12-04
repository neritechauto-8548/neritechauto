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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class FluxoCaixaControllerAuthorizationIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired UsuarioRepository usuarios;
    @Autowired PasswordEncoder encoder;

    @Test
    void aplicaPermissoesIndependentesEIsolaAsOpcoesPelaEmpresaDaSessao() throws Exception {
        long empresaA = empresa("A");
        long empresaB = empresa("B");
        String tokenSemPermissao = login(empresaA, "fluxone" + empresaA + "@qa.test", "SEM PERMISSAO", null);
        String tokenLeitura = login(empresaA, "fluxoview" + empresaA + "@qa.test", "SOMENTE LEITURA", "VIEW");
        String tokenCriacao = login(empresaA, "fluxocreate" + empresaA + "@qa.test", "CRIACAO", "CREATE");
        String tokenEdicao = login(empresaA, "fluxoedit" + empresaA + "@qa.test", "EDICAO", "EDIT");
        String tokenEstorno = login(empresaA, "fluxoreverse" + empresaA + "@qa.test", "ESTORNO", "REVERSE");
        String tokenCriacaoB = login(empresaB, "fluxocreate" + empresaB + "@qa.test", "CRIACAO B", "CREATE");

        mvc.perform(get("/v1/financeiro/fluxo-caixa/opcoes"))
                .andExpect(status().is4xxClientError());
        mvc.perform(get("/v1/financeiro/fluxo-caixa/opcoes")
                .header("Authorization", "Bearer " + tokenSemPermissao)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isForbidden());

        var respostaOpcoes = mvc.perform(get("/v1/financeiro/fluxo-caixa/opcoes")
                .header("Authorization", "Bearer " + tokenLeitura)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isOk())
                .andReturn();
        var opcoes = json.readTree(respostaOpcoes.getResponse().getContentAsString()).path("data");
        assertEquals("Fluxo A", opcoes.path("empresaNome").asText(), "Resposta resumida das opções: " + opcoes);
        assertTrue(opcoes.path("contas").isArray());
        assertTrue(opcoes.path("planos").isArray());
        assertTrue(opcoes.path("tiposDocumento").isArray());
        assertTrue(opcoes.path("funcionarios").isArray());
        for (var funcionario : opcoes.path("funcionarios")) {
            assertTrue(funcionario.path("cpf").isMissingNode());
        }
        mvc.perform(get("/v1/financeiro/fluxo-caixa")
                .header("Authorization", "Bearer " + tokenLeitura)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isOk());
        mvc.perform(get("/v1/financeiro/fluxo-caixa")
                .param("empresaId", Long.toString(empresaB))
                .header("Authorization", "Bearer " + tokenLeitura)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/financeiro/fluxo-caixa")
                .header("Authorization", "Bearer " + tokenLeitura)
                .header("X-Tenant-Id", empresaA)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoMovimento("nao autorizado")))
                .andExpect(status().isForbidden());

        mvc.perform(get("/v1/financeiro/fluxo-caixa/opcoes")
                .header("Authorization", "Bearer " + tokenCriacao)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/financeiro/fluxo-caixa")
                .header("Authorization", "Bearer " + tokenCriacao)
                .header("X-Tenant-Id", empresaA)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoMovimento("criado pela permissao de inclusao")))
                .andExpect(status().isCreated());
        assertEquals(1, jdbc.queryForObject(
                "select count(*) from fin_fluxo_caixa where empresa_id=? and descricao=?",
                Integer.class, empresaA, "criado pela permissao de inclusao"));

        mvc.perform(get("/v1/financeiro/fluxo-caixa")
                .header("Authorization", "Bearer " + tokenEdicao)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/financeiro/fluxo-caixa/9223372036854775000")
                .header("Authorization", "Bearer " + tokenEdicao)
                .header("X-Tenant-Id", empresaA)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoMovimento("edicao autorizada")))
                .andExpect(status().isNotFound());

        mvc.perform(post("/v1/financeiro/fluxo-caixa/9223372036854775000/estorno")
                .header("Authorization", "Bearer " + tokenLeitura)
                .header("X-Tenant-Id", empresaA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("planoContasId", 1, "dataEstorno", LocalDate.now().toString()))))
                .andExpect(status().isForbidden());
        mvc.perform(post("/v1/financeiro/fluxo-caixa/9223372036854775000/estorno")
                .header("Authorization", "Bearer " + tokenEstorno)
                .header("X-Tenant-Id", empresaA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("planoContasId", 1, "dataEstorno", LocalDate.now().toString()))))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/v1/financeiro/fluxo-caixa/9223372036854775000")
                .header("Authorization", "Bearer " + tokenEdicao)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isNotFound());

        var movimentoEmpresaB = mvc.perform(post("/v1/financeiro/fluxo-caixa")
                .header("Authorization", "Bearer " + tokenCriacaoB)
                .header("X-Tenant-Id", empresaB)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoMovimento("registro reservado à empresa B")))
                .andExpect(status().isCreated()).andReturn();
        long idEmpresaB = json.readTree(movimentoEmpresaB.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(get("/v1/financeiro/fluxo-caixa/{id}", idEmpresaB)
                .header("Authorization", "Bearer " + tokenLeitura)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isNotFound());
        mvc.perform(put("/v1/financeiro/fluxo-caixa/{id}", idEmpresaB)
                .header("Authorization", "Bearer " + tokenEdicao)
                .header("X-Tenant-Id", empresaA)
                .contentType(MediaType.APPLICATION_JSON).content(pedidoMovimento("tentativa de edição cruzada")))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/v1/financeiro/fluxo-caixa/{id}", idEmpresaB)
                .header("Authorization", "Bearer " + tokenEdicao)
                .header("X-Tenant-Id", empresaA))
                .andExpect(status().isNotFound());
        assertEquals(1, jdbc.queryForObject("select count(*) from fin_fluxo_caixa where empresa_id=? and id=?", Integer.class, empresaB, idEmpresaB));
    }

    @Test
    void criaTransferenciaPareadaComTarifaNaOrigemEEstaornaAsDuasPernas() throws Exception {
        long empresa = empresa("TR");
        String sufixo = Long.toString(System.nanoTime(), 36);
        long contaOrigem = jdbc.queryForObject("""
                insert into contas_bancarias
                    (empresa_id,banco_codigo,banco_nome,agencia,conta,titular_conta,cpf_cnpj_titular,ativo)
                values (?,'999','Conta QA origem','0001',?,'Titular QA','00000000000',true) returning id
                """, Long.class, empresa, "O" + sufixo);
        long contaDestino = jdbc.queryForObject("""
                insert into contas_bancarias
                    (empresa_id,banco_codigo,banco_nome,agencia,conta,titular_conta,cpf_cnpj_titular,ativo)
                values (?,'999','Conta QA destino','0001',?,'Titular QA','00000000000',true) returning id
                """, Long.class, empresa, "D" + sufixo);
        long plano = jdbc.queryForObject("""
                insert into fin_plano_contas
                    (empresa_id,codigo,nome,nivel,tipo_conta,natureza_saldo,aceita_lancamento,ativo)
                values (?,?,?,1,'RECEITA','CREDOR',true,true) returning id
                """, Long.class, empresa, "QA-" + sufixo, "Plano QA transferência");
        long tipoDocumento = jdbc.queryForObject("""
                insert into fin_tipos_documento
                    (empresa_id,sigla,descricao,gera_financeiro,documento_fiscal,liquidar_a_vista,
                     aplicar_taxa_fixa,incluir_conta_bancaria,incluir_plano_contas,bloquear_exclusao_compra,ativo)
                values (?,?,?,false,false,false,false,true,true,false,true) returning id
                """, Long.class, empresa, "QA" + sufixo, "Documento QA transferência");
        String tokenCriacao = login(empresa, "fluxotransfer" + empresa + "@qa.test", "TRANSFERENCIA", "CREATE");
        String tokenEstorno = login(empresa, "fluxoestorno" + empresa + "@qa.test", "ESTORNO TRANSFERENCIA", "REVERSE");
        var request = Map.of(
                "dataMovimento", LocalDate.now().toString(),
                "descricao", "QA transferência " + sufixo,
                "tipoMovimentacao", "SAIDA",
                "valor", new BigDecimal("75.25"),
                "tarifa", new BigDecimal("2.50"),
                "contaBancariaId", contaOrigem,
                "contaDestinoId", contaDestino,
                "planoContasId", plano,
                "tipoDocumentoId", tipoDocumento,
                "documentoTipo", "FINANCEIRO");

        var criada = mvc.perform(post("/v1/financeiro/fluxo-caixa")
                .header("Authorization", "Bearer " + tokenCriacao)
                .header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request)))
                .andExpect(status().isCreated()).andReturn();
        var responseData = json.readTree(criada.getResponse().getContentAsString()).path("data");
        long movimentoOrigem = responseData.path("id").asLong();
        assertEquals(contaOrigem, responseData.path("contaBancariaId").asLong());
        assertEquals(contaDestino, responseData.path("contaDestinoId").asLong());
        assertEquals(plano, responseData.path("planoContasId").asLong());
        assertEquals(tipoDocumento, responseData.path("tipoDocumentoId").asLong());
        var pernas = jdbc.queryForList("""
                select id,tipo_movimentacao,conta_bancaria_id,conta_destino_id,transferencia_id,valor,tarifa,estornado
                from fin_fluxo_caixa where empresa_id=? and transferencia_id=? order by tipo_movimentacao
                """, empresa, movimentoOrigem);
        assertEquals(2, pernas.size());
        var saida = pernas.stream().filter(perna -> "SAIDA".equals(perna.get("tipo_movimentacao"))).findFirst().orElseThrow();
        var entrada = pernas.stream().filter(perna -> "ENTRADA".equals(perna.get("tipo_movimentacao"))).findFirst().orElseThrow();
        assertEquals(contaOrigem, ((Number) saida.get("conta_bancaria_id")).longValue());
        assertEquals(contaDestino, ((Number) saida.get("conta_destino_id")).longValue());
        assertEquals(contaDestino, ((Number) entrada.get("conta_bancaria_id")).longValue());
        assertEquals(contaOrigem, ((Number) entrada.get("conta_destino_id")).longValue());
        assertEquals(movimentoOrigem, ((Number) entrada.get("transferencia_id")).longValue());
        assertEquals(new BigDecimal("75.25"), saida.get("valor"));
        assertEquals(new BigDecimal("75.25"), entrada.get("valor"));
        assertEquals(new BigDecimal("2.50"), saida.get("tarifa"));
        assertEquals(new BigDecimal("0.00"), entrada.get("tarifa"));

        mvc.perform(post("/v1/financeiro/fluxo-caixa/{id}/estorno", movimentoOrigem)
                .header("Authorization", "Bearer " + tokenEstorno)
                .header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("planoContasId", plano, "dataEstorno", LocalDate.now().toString()))))
                .andExpect(status().isCreated());
        assertEquals(2, jdbc.queryForObject("""
                select count(*) from fin_fluxo_caixa
                where empresa_id=? and transferencia_id=? and estornado=true
                """, Integer.class, empresa, movimentoOrigem));
        assertEquals(2, jdbc.queryForObject("""
                select count(*) from fin_fluxo_caixa
                where empresa_id=? and transferencia_id=? and estorno_de_id is not null
                """, Integer.class, empresa, movimentoOrigem));
        mvc.perform(post("/v1/financeiro/fluxo-caixa/{id}/estorno", movimentoOrigem)
                .header("Authorization", "Bearer " + tokenEstorno)
                .header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("planoContasId", plano, "dataEstorno", LocalDate.now().toString()))))
                .andExpect(status().isNotFound());

        var movimentoManual = mvc.perform(post("/v1/financeiro/fluxo-caixa")
                .header("Authorization", "Bearer " + tokenCriacao)
                .header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of(
                        "dataMovimento", LocalDate.now().toString(), "descricao", "QA movimento manual " + sufixo,
                        "tipoMovimentacao", "ENTRADA", "valor", new BigDecimal("20.00"),
                        "contaBancariaId", contaOrigem, "planoContasId", plano, "tipoDocumentoId", tipoDocumento))))
                .andExpect(status().isCreated()).andReturn();
        long idMovimentoManual = json.readTree(movimentoManual.getResponse().getContentAsString()).path("data").path("id").asLong();
        mvc.perform(post("/v1/financeiro/fluxo-caixa/{id}/estorno", idMovimentoManual)
                .header("Authorization", "Bearer " + tokenEstorno)
                .header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("planoContasId", plano, "dataEstorno", LocalDate.now().toString()))))
                .andExpect(status().isCreated());
        assertEquals(1, jdbc.queryForObject("select count(*) from fin_fluxo_caixa where empresa_id=? and id=? and estornado=true", Integer.class, empresa, idMovimentoManual));
        assertEquals(1, jdbc.queryForObject("select count(*) from fin_fluxo_caixa where empresa_id=? and estorno_de_id=?", Integer.class, empresa, idMovimentoManual));
        mvc.perform(post("/v1/financeiro/fluxo-caixa/{id}/estorno", idMovimentoManual)
                .header("Authorization", "Bearer " + tokenEstorno)
                .header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("planoContasId", plano, "dataEstorno", LocalDate.now().toString()))))
                .andExpect(status().isNotFound());
    }

    @Test
    void filtraNaturezaContaPeriodoTermoEPaginacaoSemMisturarRegistros() throws Exception {
        long empresa = empresa("PG");
        String sufixo = Long.toString(System.nanoTime(), 36);
        long contaA = jdbc.queryForObject("""
                insert into contas_bancarias (empresa_id,banco_codigo,banco_nome,agencia,conta,titular_conta,cpf_cnpj_titular,ativo)
                values (?,'999',?,'0001',?,'Titular QA','00000000000',true) returning id
                """, Long.class, empresa, "Conta QA A " + sufixo, "A" + sufixo);
        long contaB = jdbc.queryForObject("""
                insert into contas_bancarias (empresa_id,banco_codigo,banco_nome,agencia,conta,titular_conta,cpf_cnpj_titular,ativo)
                values (?,'999',?,'0001',?,'Titular QA','00000000000',true) returning id
                """, Long.class, empresa, "Conta QA B " + sufixo, "B" + sufixo);
        String token = login(empresa, "fluxolist" + empresa + "@qa.test", "LISTAGEM", "CREATE_VIEW");
        String prefixo = "QA-LISTA-" + sufixo;
        LocalDate dataInicial = LocalDate.now().minusDays(3);
        LocalDate dataMeio = LocalDate.now().minusDays(2);
        LocalDate dataFinal = LocalDate.now().minusDays(1);
        long entradaAntiga = criarMovimento(token, empresa, prefixo + " entrada antiga", dataInicial, "ENTRADA", contaA);
        long saida = criarMovimento(token, empresa, prefixo + " saída", dataMeio, "SAIDA", contaB);
        long entradaRecente = criarMovimento(token, empresa, prefixo + " entrada recente", dataFinal, "ENTRADA", contaA);

        var termo = json.readTree(mvc.perform(get("/v1/financeiro/fluxo-caixa")
                .param("termo", prefixo).param("includeClosed", "true").param("sort", "id,asc")
                .header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data");
        assertEquals(3, termo.path("totalElements").asInt());

        var somenteEntradas = lista(token, empresa, prefixo, Map.of("tipoMovimentacao", "ENTRADA"));
        assertEquals(2, somenteEntradas.path("totalElements").asInt());
        var somenteContaA = lista(token, empresa, prefixo, Map.of("contaBancariaId", Long.toString(contaA)));
        assertEquals(2, somenteContaA.path("totalElements").asInt());
        var periodo = lista(token, empresa, prefixo, Map.of("dataInicio", dataInicial.toString(), "dataFim", dataMeio.toString()));
        assertEquals(2, periodo.path("totalElements").asInt());

        var pagina0 = json.readTree(mvc.perform(get("/v1/financeiro/fluxo-caixa")
                .param("termo", prefixo).param("includeClosed", "true").param("sort", "id,asc").param("page", "0").param("size", "2")
                .header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data");
        var pagina1 = json.readTree(mvc.perform(get("/v1/financeiro/fluxo-caixa")
                .param("termo", prefixo).param("includeClosed", "true").param("sort", "id,asc").param("page", "1").param("size", "2")
                .header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data");
        assertEquals(2, pagina0.path("content").size());
        assertEquals(1, pagina1.path("content").size());
        assertEquals(3, pagina0.path("totalElements").asInt());
        var idsPagina0 = java.util.stream.StreamSupport.stream(pagina0.path("content").spliterator(), false)
                .map(item -> item.path("id").asLong()).toList();
        assertTrue(!idsPagina0.contains(pagina1.path("content").get(0).path("id").asLong()));
        assertTrue(idsPagina0.contains(entradaAntiga));
        assertTrue(idsPagina0.contains(saida));
        assertEquals(entradaRecente, pagina1.path("content").get(0).path("id").asLong());

        mvc.perform(get("/v1/financeiro/fluxo-caixa")
                .param("dataInicio", dataFinal.toString()).param("dataFim", dataInicial.toString())
                .header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa))
                .andExpect(status().isBadRequest());
    }

    private long criarMovimento(String token, long empresa, String descricao, LocalDate data, String natureza, long conta) throws Exception {
        var response = mvc.perform(post("/v1/financeiro/fluxo-caixa")
                .header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("dataMovimento", data.toString(), "descricao", descricao,
                        "tipoMovimentacao", natureza, "valor", new BigDecimal("15.00"), "contaBancariaId", conta))))
                .andExpect(status().isCreated()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).path("data").path("id").asLong();
    }

    private com.fasterxml.jackson.databind.JsonNode lista(String token, long empresa, String termo, Map<String, String> filtros) throws Exception {
        var builder = get("/v1/financeiro/fluxo-caixa").param("termo", termo).param("includeClosed", "true")
                .header("Authorization", "Bearer " + token).header("X-Tenant-Id", empresa);
        filtros.forEach(builder::param);
        return json.readTree(mvc.perform(builder).andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("data");
    }

    private String pedidoMovimento(String descricao) throws Exception {
        return json.writeValueAsString(Map.of(
                "dataMovimento", LocalDate.now().toString(),
                "descricao", descricao,
                "tipoMovimentacao", "ENTRADA",
                "valor", 10));
    }


    private long empresa(String suffix) {
        long id = jdbc.queryForObject(
                "insert into empresa (cnpj,nome_fantasia,ativo,data_cadastro) values (?,?,true,now()) returning id",
                Long.class, suffix + Long.toString(System.nanoTime(), 36), "Fluxo " + suffix);
        jdbc.update("""
                insert into assinaturas_empresas
                    (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status, subscription_ends_at)
                select ?, id, current_date, current_date + 30, 0, 'ATIVO', now() + interval '30 days'
                from planos_assinatura where nivel=3 and ativo
                """, id);
        return id;
    }

    private String login(long empresa, String email, String descricaoGrupo, String permissao) throws Exception {
        var grupo = grupos.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresa)
                .comDescricao(descricaoGrupo).naoSistema().build());
        if (permissao != null) {
            switch (permissao) {
                case "VIEW" -> jdbc.update("update grupos_usuarios set perm_lancamento_bancario_visualizar_movimento_caixa='S' where id=? and empresa_id=?", grupo.getId(), empresa);
                case "CREATE" -> jdbc.update("update grupos_usuarios set perm_lancamento_bancario_adicionar_movimento_caixa='S' where id=? and empresa_id=?", grupo.getId(), empresa);
                case "CREATE_VIEW" -> jdbc.update("update grupos_usuarios set perm_lancamento_bancario_adicionar_movimento_caixa='S', perm_lancamento_bancario_visualizar_movimento_caixa='S' where id=? and empresa_id=?", grupo.getId(), empresa);
                case "EDIT" -> jdbc.update("update grupos_usuarios set perm_lancamento_bancario_editar_lancamento_bancario='S' where id=? and empresa_id=?", grupo.getId(), empresa);
                case "REVERSE" -> jdbc.update("update grupos_usuarios set perm_lancamento_bancario_estornar_lancamento_bancario='S' where id=? and empresa_id=?", grupo.getId(), empresa);
                default -> throw new IllegalArgumentException("Permissão de teste inválida");
            }
        }
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode("senha123")).comGrupo(grupo).build());
        var response = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(response.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
