package com.neritech.saas.gestaoUsuarios.controller;

import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.domain.Permissao;
import com.neritech.saas.gestaoUsuarios.service.PermissaoService;
import com.neritech.saas.security.JwtService;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.gestaoUsuarios.repository.SessaoUsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestPropertySource(properties = "neritech.tenancy.web.enabled=false")
@WebMvcTest(PermissaoController.class)
@AutoConfigureMockMvc(addFilters = false)
class PermissaoControllerTest {

    @MockBean
    private com.neritech.saas.portalCliente.auth.PortalAuthService portalAuthService;

    @MockBean
    private com.neritech.saas.empresa.service.AutorizacaoAssinaturaService autorizacaoAssinaturaService;

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private PermissaoService permissaoService;

    @MockBean
    private SessaoUsuarioRepository sessaoUsuarioRepository;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private AssinaturaEmpresaRepository assinaturaEmpresaRepository;

    @Test
    @DisplayName("GET /permissoes - Deve listar permissões")
    void deveListarPermissoes() throws Exception {
        // Arrange
        when(permissaoService.listarCatalogoDeGrupos())
                .thenReturn(com.neritech.saas.gestaoUsuarios.domain.CatalogoPermissoesGrupo.PERMISSOES);

        // Act & Assert
        mockMvc.perform(get("/v1/permissoes")
                .header("X-Tenant-Id", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].chave").value("Nota Fiscal"))
                .andExpect(jsonPath("$.data[?(@.valor == 'perm_usuario_adicionar_usuarios')].descricao")
                        .value(org.hamcrest.Matchers.contains("Adicionar Usuários")));
    }
}
