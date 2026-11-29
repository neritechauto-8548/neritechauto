package com.neritech.saas.empresa;

import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.service.ConfiguracaoComplementarEmpresaService;
import com.neritech.saas.empresa.service.ItensConfiguracaoService;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcPrint;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
class EmpresaConfiguracoesPostgresIntegrationTest extends AbstractIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired ConfiguracaoComplementarEmpresaService configuracoes;
    @Autowired ItensConfiguracaoService itens;
    @Autowired GrupoUsuarioRepository grupos;
    @Autowired UsuarioRepository usuarios;
    private Long empresa;
    private Long outraEmpresa;

    @BeforeEach
    void configurarEmpresaSintetica() {
        empresa = inserirEmpresa();
        outraEmpresa = inserirEmpresa();
        String email = "empresa-qa-" + empresa + "@example.test";
        var grupo = grupos.save(TestDataBuilder.umGrupoUsuario().comEmpresaId(empresa).comNome("ADMIN").build());
        usuarios.saveAndFlush(TestDataBuilder.umUsuario().comEmpresaId(empresa).comEmail(email).comGrupo(grupo).build());
        TenantContext.setCurrentTenant(empresa);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(
                        email, "",
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))));
    }

    private Long inserirEmpresa() {
        return jdbc.queryForObject("""
                INSERT INTO empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro, empresa_principal)
                VALUES (?, 'Oficina QA', 'Oficina QA', true, now(), false) RETURNING id
                """, Long.class, "QA-" + Long.toString(System.nanoTime(), 36));
    }

    @AfterEach
    void limparContextoAutenticado() {
        SecurityContextHolder.clearContext();
        TenantContext.clear();
    }

    @Test
    @Transactional
    void atualizaRelêValidaVersaoEReverteConfiguracaoDentroDaTransacao() {
        var original = configuracoes.salvar("ATENDIMENTO", new ConfiguracaoComplementarEmpresaService.Alteracao(
                Map.of("campoKmObrigatorio", false, "campoNivelTanqueObrigatorio", true), null));
        Boolean valorOriginal = (Boolean) original.dados().get("campoKmObrigatorio");
        Map<String, Object> alterados = new HashMap<>();
        alterados.put("campoKmObrigatorio", !Boolean.TRUE.equals(valorOriginal));

        var salvo = configuracoes.salvar("ATENDIMENTO",
                new ConfiguracaoComplementarEmpresaService.Alteracao(alterados, original.versao()));
        assertEquals(!Boolean.TRUE.equals(valorOriginal), salvo.dados().get("campoKmObrigatorio"));
        assertEquals(original.versao() + 1, salvo.versao());

        var atualizado = configuracoes.listar().stream()
                .filter(item -> item.secao().equals("ATENDIMENTO"))
                .findFirst().orElseThrow();
        assertEquals(salvo.versao(), atualizado.versao());
        assertEquals(salvo.dados().get("campoKmObrigatorio"), atualizado.dados().get("campoKmObrigatorio"));
        assertEquals(Boolean.TRUE, atualizado.dados().get("campoNivelTanqueObrigatorio"));
        assertEquals(new ConfiguracaoComplementarEmpresaService.CamposObrigatoriosOs(true, true),
                configuracoes.camposObrigatoriosOs());

        var conflito = assertThrows(ResponseStatusException.class, () -> configuracoes.salvar("ATENDIMENTO",
                new ConfiguracaoComplementarEmpresaService.Alteracao(alterados, original.versao())));
        assertEquals(HttpStatus.CONFLICT, conflito.getStatusCode());

        var restaurado = configuracoes.salvar("ATENDIMENTO",
                new ConfiguracaoComplementarEmpresaService.Alteracao(original.dados(), salvo.versao()));
        assertEquals(valorOriginal, restaurado.dados().get("campoKmObrigatorio"));
    }

    @Test
    @Transactional
    void executaCrudDeTagComAuditoriaEImpedeAcessoPorOutroTenant() {
        String descricao = "TESTE_MVP_POSTGRES_" + UUID.randomUUID();
        var criada = itens.criar(new ItensConfiguracaoService.Alteracao(
                "ORDEM_SERVICO_TAG_ITEM", descricao, "#899198"));
        assertTrue(itens.listar("ORDEM_SERVICO_TAG_ITEM", descricao).stream()
                .anyMatch(item -> item.id().equals(criada.id())));

        var editada = itens.editar(criada.id(), new ItensConfiguracaoService.Alteracao(
                "ORDEM_SERVICO_TAG_ITEM", descricao + "_EDITADA", "#4367E8"));
        assertEquals(descricao + "_EDITADA", editada.descricao());

        TenantContext.setCurrentTenant(outraEmpresa);
        var foraDoTenant = assertThrows(ResponseStatusException.class, () -> itens.excluir(
                criada.id(), "ORDEM_SERVICO_TAG_ITEM"));
        assertEquals(HttpStatus.NOT_FOUND, foraDoTenant.getStatusCode());

        TenantContext.setCurrentTenant(empresa);
        itens.excluir(criada.id(), "ORDEM_SERVICO_TAG_ITEM");
        assertTrue(itens.listar("ORDEM_SERVICO_TAG_ITEM", descricao).stream()
                .noneMatch(item -> item.id().equals(criada.id())));
    }
}
