package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.rh.domain.Funcionario;
import com.neritech.saas.rh.domain.enums.StatusFuncionario;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import java.util.LinkedHashMap;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class TransportadoraTenantIntegrationTest extends AbstractIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired GrupoUsuarioRepository funcoes;
    @Autowired UsuarioRepository usuarios;
    @Autowired FuncionarioRepository funcionarios;
    @Autowired PasswordEncoder encoder;

    @Test
    @org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable(named = "NERITECH_CRIAR_CONTA_PLAYWRIGHT_TRANSPORTADORAS", matches = "true")
    void preparaContaFicticiaDoPlaywright() {
        String email = System.getenv("NERITECH_TEST_USERNAME");
        String senha = System.getenv("NERITECH_TEST_PASSWORD");
        assertThat(email).startsWith("transportadoras-browser-").endsWith("@t.invalid");
        assertThat(senha).isNotNull().hasSizeGreaterThanOrEqualTo(24);
        long empresa = empresa("PW");
        var grupo = funcoes.save(TestDataBuilder.umGrupoUsuario().comNome("ADMIN").comEmpresaId(empresa).build());
        var usuario = usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode(senha)).comGrupo(grupo).build());
        var funcionario = new Funcionario();
        funcionario.setEmpresaId(empresa);
        funcionario.setUsuarioId(usuario.getId());
        funcionario.setNomeCompleto("Operador fictício de Transportadoras");
        funcionario.setMatricula("transportadoras-qa");
        funcionario.setDataAdmissao(java.time.LocalDate.now());
        funcionario.setStatus(StatusFuncionario.ATIVO);
        funcionarios.save(funcionario);
    }

    @Test void documentosDuplicadosEReusoExplicitoSemOutroCadastro() throws Exception {
        long empresa = empresa("A");
        String token = login(empresa, "carrier1" + empresa + "@t.invalid", "ADMIN");
        String payload = request("11222333000181", null, true);
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated());
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isConflict());
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(request("00000000000000", null, true)))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("tipoPessoa", "FISICA",
                    "nomeFantasia", "Transportadora física", "cpf", "11111111111",
                    "modalidade", "RODOVIARIO"))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("tipoPessoa", "JURIDICA",
                    "nomeFantasia", "CEP inválido", "cnpj", "11222333000181",
                    "cep", "abc", "modalidade", "RODOVIARIO"))))
                .andExpect(status().isUnprocessableEntity());
        long supplierId = jdbc.queryForObject("""
            INSERT INTO fornecedores (empresa_id, tipo_pessoa, nome_fantasia, cnpj, ativo,
                                      transportadora, transportadora_ativa, data_cadastro)
            VALUES (?, 'JURIDICA', 'Fornecedor Compartilhado', '11444777000161', true, false, false, now())
            RETURNING id
            """, Long.class, empresa);
        // O drawer não expõe fornecedorId: mesmo documento deve reutilizar cadastro fiscal.
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(request("11444777000161", null, true)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.fornecedorId").value(supplierId));
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(request("11444777000161", supplierId, true)))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("""
            SELECT COUNT(*) FROM fornecedores WHERE empresa_id=? AND cnpj = '11444777000161'
            """, Long.class, empresa)).isEqualTo(1L);
        mvc.perform(delete("/v1/transportadoras/{id}", supplierId)
                .header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForMap("SELECT nome_fantasia, ativo, transportadora FROM fornecedores WHERE id=?", supplierId))
                .containsEntry("nome_fantasia", "Fornecedor Compartilhado")
                .containsEntry("ativo", true).containsEntry("transportadora", false);
        mvc.perform(get("/v1/transportadoras/{id}", supplierId)
                .header("Authorization", "Bearer " + token)).andExpect(status().isNotFound());
    }

    @Test void vinculoPedidoPreservaDocumentoEInativacaoNaoDesativaFornecedor() throws Exception {
        long a = empresa("A");
        long b = empresa("B");
        String tokenA = login(a, "carrierA" + a + "@t.invalid", "ADMIN");
        String tokenB = login(b, "carrierB" + b + "@t.invalid", "ADMIN");
        String tokenViewer = login(a, "carrierV" + a + "@t.invalid", "SEM_ACESSO");
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content(request("11222333000181", null, true)))
                .andExpect(status().isCreated());
        long carrier = jdbc.queryForObject("""
            SELECT id FROM fornecedores WHERE empresa_id=? AND transportadora=true
            """, Long.class, a);
        long sourceSupplier = jdbc.queryForObject("""
            INSERT INTO fornecedores (empresa_id, tipo_pessoa, nome_fantasia, cnpj, ativo, data_cadastro)
            VALUES (?, 'JURIDICA', 'Peças Oficina', '11444777000161', true, now()) RETURNING id
            """, Long.class, a);
        long purchase = jdbc.queryForObject("""
            INSERT INTO pedidos_fornecedor (empresa_id, fornecedor_id, numero_pedido, responsavel,
                numero_nf, status, data_cadastro) VALUES (?, ?, 750, 'Comprador', 'NF-PRESERVADA', 'RECEBIDO', now())
            RETURNING id
            """, Long.class, a, sourceSupplier);
        long otherPurchase = jdbc.queryForObject("""
            INSERT INTO pedidos_fornecedor (empresa_id, fornecedor_id, numero_pedido, responsavel,
                status, data_cadastro) VALUES (?, ?, 751, 'Comprador', 'PENDENTE', now()) RETURNING id
            """, Long.class, b, fornecedorBasico(b));
        mvc.perform(get("/v1/transportadoras/{id}", carrier)
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isForbidden());
        mvc.perform(put("/v1/transportadoras/{id}/pedidos/{pedido}", carrier, otherPurchase)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content("{\"documentoRastreio\":\"TESTE\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/transportadoras/{id}/pedidos/{pedido}", carrier, purchase)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content("{\"documentoRastreio\":\"TRK-01\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.numeroNf").value("NF-PRESERVADA"))
                .andExpect(jsonPath("$.data.documentoRastreio").value("TRK-01"));
        mvc.perform(get("/v1/transportadoras/pedidos/{id}", purchase)
                .header("Authorization", "Bearer " + tokenB)).andExpect(status().isForbidden());
        mvc.perform(put("/v1/transportadoras/{id}", carrier)
                .header("Authorization", "Bearer " + tokenA)
                .header("If-Match", "0")
                .contentType(MediaType.APPLICATION_JSON)
                .content(request("33200000000194", carrier, true)))
                .andExpect(status().isConflict());
        mvc.perform(delete("/v1/transportadoras/{id}", carrier)
                .header("Authorization", "Bearer " + tokenViewer)).andExpect(status().isForbidden());
        // A exclusão física é recusada quando há uma FK preenchida em pedido histórico.
        mvc.perform(delete("/v1/transportadoras/{id}", carrier)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT ativo FROM fornecedores WHERE id=?", Boolean.class, carrier)).isTrue();
        assertThat(jdbc.queryForObject("SELECT transportadora_ativa FROM fornecedores WHERE id=?",
                Boolean.class, carrier)).isTrue();
        assertThat(jdbc.queryForObject("SELECT numero_nf FROM pedidos_fornecedor WHERE id=?",
                String.class, purchase)).isEqualTo("NF-PRESERVADA");
        assertThat(jdbc.queryForObject("SELECT transportadora_id FROM pedidos_fornecedor WHERE id=?",
                Long.class, purchase)).isEqualTo(carrier);
        // O pedido histórico impede a remoção do papel logístico.
        long novoPedido = jdbc.queryForObject("""
            INSERT INTO pedidos_fornecedor (empresa_id, fornecedor_id, numero_pedido, responsavel,
                status, data_cadastro) VALUES (?, ?, 752, 'Comprador', 'PENDENTE', now()) RETURNING id
            """, Long.class, a, sourceSupplier);
        mvc.perform(put("/v1/transportadoras/{id}/pedidos/{pedido}", carrier, novoPedido)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk());
        // IDs de outra empresa continuam proibidos (tenant precede status).
        mvc.perform(put("/v1/transportadoras/{id}/pedidos/{pedido}", carrier, otherPurchase)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        // Edição versionada preserva o papel logístico, sem trocar o fornecedor.
        Integer versaoAtual = jdbc.queryForObject(
                "SELECT versao FROM fornecedores WHERE id=?", Integer.class, carrier);
        mvc.perform(put("/v1/transportadoras/{id}", carrier)
                .header("Authorization", "Bearer " + tokenA)
                .header("If-Match", Integer.toString(versaoAtual))
                .contentType(MediaType.APPLICATION_JSON)
                .content(request("11222333000181", carrier, true)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.ativo").value(true));
        mvc.perform(put("/v1/transportadoras/{id}/pedidos/{pedido}", carrier, novoPedido)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk());
        mvc.perform(get("/v1/transportadoras/{id}/historico", carrier)
                .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").isNumber());
        int versaoAtiva = jdbc.queryForObject("SELECT versao FROM fornecedores WHERE id=?", Integer.class, carrier);
        mvc.perform(put("/v1/transportadoras/{id}", carrier).header("Authorization", "Bearer " + tokenA)
                .header("If-Match", Integer.toString(versaoAtiva)).contentType(MediaType.APPLICATION_JSON)
                .content(request("11222333000181", carrier, false)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.ativo").value(false));
        mvc.perform(put("/v1/transportadoras/{id}/pedidos/{pedido}", carrier, novoPedido)
                .header("Authorization", "Bearer " + tokenA)
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isConflict());
        mvc.perform(get("/v1/transportadoras/pedidos/{id}", purchase)
                .header("Authorization", "Bearer " + tokenA)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.numeroNf").value("NF-PRESERVADA"));
        assertThat(jdbc.queryForObject("SELECT ativo FROM fornecedores WHERE id=?", Boolean.class, carrier)).isTrue();
    }

    @Test void pesquisaDocumentosFormatadosEValidaTelefoneEUf() throws Exception {
        long empresa = empresa("F");
        String token = login(empresa, "carrierDoc" + empresa + "@t.invalid", "ADMIN");
        String authorization = "Bearer " + token;
        String caminho = "/v1/transportadoras";
        var payload = (com.fasterxml.jackson.databind.node.ObjectNode) json.readTree(request("ab.12c.d34/ef56-02", null, true));
        payload.put("telefone", "(81) 99999-9999").put("numero", "S/N");
        mvc.perform(post(caminho).header("Authorization", authorization).contentType(MediaType.APPLICATION_JSON)
                .content(payload.toString())).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.cnpj").value("AB12CD34EF5602"))
                .andExpect(jsonPath("$.data.telefone").value("81999999999"))
                .andExpect(jsonPath("$.data.numero").value("S/N"));
        mvc.perform(get(caminho).header("Authorization", authorization)
                .param("busca", "AB.12C.D34/EF56-02").param("sort", "nomeFantasia,asc"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1));
        payload.put("cnpj", "11444777000161").put("estado", "XX");
        mvc.perform(post(caminho).header("Authorization", authorization).contentType(MediaType.APPLICATION_JSON)
                .content(payload.toString())).andExpect(status().isUnprocessableEntity());
        payload.put("estado", "PE").put("telefone", "81999-000");
        mvc.perform(post(caminho).header("Authorization", authorization).contentType(MediaType.APPLICATION_JSON)
                .content(payload.toString())).andExpect(status().isUnprocessableEntity());
    }

    @Test void enderecoEstruturadoRetornaNaApiEExigeCamposObrigatorios() throws Exception {
        long empresa = empresa("E");
        String token = login(empresa, "carrierEndereco" + empresa + "@t.invalid", "ADMIN");
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(request("11222333000181", null, true)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.cep").value("54510000"))
                .andExpect(jsonPath("$.data.inscricaoEstadual").value("ISENTO"))
                .andExpect(jsonPath("$.data.logradouro").value("Rua A"))
                .andExpect(jsonPath("$.data.numero").value("100"))
                .andExpect(jsonPath("$.data.bairro").value("Centro"));
        assertThat(jdbc.queryForObject("""
                SELECT logradouro FROM fornecedores
                WHERE empresa_id=? AND transportadora=true
                """, String.class, empresa)).isEqualTo("Rua A");

        var invalido = new LinkedHashMap<String, Object>();
        invalido.put("tipoPessoa", "JURIDICA");
        invalido.put("nomeFantasia", "Transportadora sem endereço");
        invalido.put("cnpj", "11444777000161");
        invalido.put("modalidade", "RODOVIARIO");
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(invalido)))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test void conflitoDeVersaoPerfilEIsolamentoDeListagem() throws Exception {
        long a = empresa("A"), b = empresa("B");
        String token = login(a, "carrierC" + a + "@t.invalid", "ADMIN");
        String other = login(b, "carrierD" + b + "@t.invalid", "ADMIN");
        String viewer = login(a, "carrierNo" + a + "@t.invalid", "SEM_ACESSO");
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(request("11222333000181", null, true)))
                .andExpect(status().isCreated());
        long carrier = jdbc.queryForObject("SELECT id FROM fornecedores WHERE empresa_id=? AND transportadora=true",
                Long.class, a);
        mvc.perform(get("/v1/transportadoras").header("Authorization", "Bearer " + other)
                .param("size", "20")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mvc.perform(post("/v1/transportadoras").header("Authorization", "Bearer " + viewer)
                .contentType(MediaType.APPLICATION_JSON).content(request("11444777000161", null, true)))
                .andExpect(status().isForbidden());
        mvc.perform(put("/v1/transportadoras/{id}", carrier).header("Authorization", "Bearer " + token)
                .header("If-Match", "-1").contentType(MediaType.APPLICATION_JSON)
                .content(request("11222333000181", carrier, true))).andExpect(status().isConflict());
        mvc.perform(put("/v1/transportadoras/{id}", carrier).header("Authorization", "Bearer " + other)
                .header("If-Match", "0").contentType(MediaType.APPLICATION_JSON)
                .content(request("11222333000181", carrier, true))).andExpect(status().isForbidden());
    }

    private String request(String cnpj, Long supplierId, boolean ativo) throws Exception {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("fornecedorId", supplierId);
        data.put("tipoPessoa", "JURIDICA");
        data.put("nomeFantasia", "Transporte Teste");
        data.put("razaoSocial", "Transportes Teste Ltda");
        data.put("cnpj", cnpj);
        data.put("contato", "Equipe");
        data.put("telefone", "81999999999");
        data.put("email", "contato@teste.com");
        data.put("endereco", "Rua A");
        data.put("inscricaoEstadual", "ISENTO");
        data.put("cep", "54510000");
        data.put("logradouro", "Rua A");
        data.put("numero", "100");
        data.put("bairro", "Centro");
        data.put("complemento", "Galpão 1");
        data.put("cidade", "Recife");
        data.put("estado", "PE");
        data.put("modalidade", "RODOVIARIO");
        data.put("ativo", ativo);
        return json.writeValueAsString(data);
    }
    private long empresa(String suffix) {
        long id = jdbc.queryForObject("""
            INSERT INTO empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro)
            VALUES (?, ?, ?, true, now()) RETURNING id
            """, Long.class, suffix + Long.toString(System.nanoTime(), 36), "Empresa " + suffix, "Empresa " + suffix);
        int assinaturas = jdbc.update("""
            INSERT INTO assinaturas_empresas (empresa_id, plano_id, data_inicio, data_fim, valor_mensal, status)
            SELECT ?, id, current_date, current_date + 30, 0, 'ATIVO'
            FROM planos_assinatura WHERE nivel = 3 AND ativo ORDER BY id LIMIT 1
            """, id);
        assertThat(assinaturas).isEqualTo(1);
        return id;
    }
    private long fornecedorBasico(long tenant) {
        return jdbc.queryForObject("""
            INSERT INTO fornecedores (empresa_id, tipo_pessoa, nome_fantasia, ativo, data_cadastro)
            VALUES (?, 'JURIDICA', 'Fornecedor', true, now()) RETURNING id
            """, Long.class, tenant);
    }
    private String login(long empresa, String email, String role) throws Exception {
        var funcao = funcoes.save(TestDataBuilder.umGrupoUsuario().comNome(role).comEmpresaId(empresa).build());
        usuarios.save(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email)
                .comSenha(encoder.encode("senha123")) .comGrupo(funcao).build());
        var result = mvc.perform(post("/auth/login").header("X-Tenant-Id", Long.toString(empresa))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "senha", "senha123"))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
