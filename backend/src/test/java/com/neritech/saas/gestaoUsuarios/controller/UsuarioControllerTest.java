package com.neritech.saas.gestaoUsuarios.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.TestDataBuilder;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioRequest;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioResponse;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import com.neritech.saas.security.JwtService;
import com.neritech.saas.gestaoUsuarios.repository.SessaoUsuarioRepository;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Import;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestPropertySource(properties = "neritech.tenancy.web.enabled=false")
@WebMvcTest(UsuarioController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(UsuarioControllerTest.SegurancaDeMetodos.class)
class UsuarioControllerTest {

    @MockBean
    private com.neritech.saas.portalCliente.auth.PortalAuthService portalAuthService;

    @MockBean
    private com.neritech.saas.empresa.service.AutorizacaoAssinaturaService autorizacaoAssinaturaService;

    @TestConfiguration
    @EnableMethodSecurity
    static class SegurancaDeMetodos {}

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private UsuarioService usuarioService;

    @MockBean
    private SessaoUsuarioRepository sessaoUsuarioRepository;

    @MockBean
    private JwtService jwtService;

    @MockBean
    private AssinaturaEmpresaRepository assinaturaEmpresaRepository;

    private UsuarioRequest usuarioRequest;
    private UsuarioResponse usuarioResponse;

    @BeforeEach
    void setUp() {
        usuarioRequest = TestDataBuilder.umUsuarioRequest().build();
        usuarioResponse = new UsuarioResponse();
        usuarioResponse.setId(1L);
        usuarioResponse.setNomeCompleto(usuarioRequest.getNomeCompleto());
        usuarioResponse.setEmail(usuarioRequest.getEmail());
    }

    @Test
    @DisplayName("POST /usuarios - Deve retornar 200 e usuário criado")
    @WithMockUser(authorities = "perm_usuario_adicionar_usuarios")
    void deveCriarUsuario() throws Exception {
        // Arrange
        when(usuarioService.create(any(UsuarioRequest.class))).thenReturn(usuarioResponse);

        // Act & Assert
        mockMvc.perform(post("/usuarios")
                .header("X-Tenant-Id", "1")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(usuarioRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(1))
                .andExpect(jsonPath("$.data.email").value(usuarioRequest.getEmail()));
    }

    @Test
    @WithMockUser(authorities = {"GERAL_CONFIG_SISTEMA", "perm_usuario_visualizar_usuarios"})
    void recusaCadastroEConviteSemPermissaoEspecifica() throws Exception {
        for (String rota : java.util.List.of("/usuarios", "/usuarios/convites")) {
            mockMvc.perform(post(rota).contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(usuarioRequest)))
                    .andExpect(status().isForbidden());
        }
        verifyNoInteractions(usuarioService);
    }

    @Test
    @DisplayName("GET /usuarios/{id} - Deve retornar usuário")
    @WithMockUser(authorities = "perm_usuario_visualizar_usuarios")
    void deveRetornarUsuarioPorId() throws Exception {
        // Arrange
        when(usuarioService.findById(1L)).thenReturn(usuarioResponse);

        // Act & Assert
        mockMvc.perform(get("/usuarios/1")
                .header("X-Tenant-Id", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(1));
    }

    @Test
    @DisplayName("PUT /usuarios/{id} - Deve atualizar usuário")
    @WithMockUser(authorities = "perm_usuario_editar_usuarios")
    void deveAtualizarUsuario() throws Exception {
        // Arrange
        when(usuarioService.update(eq(1L), any(UsuarioRequest.class))).thenReturn(usuarioResponse);

        // Act & Assert
        mockMvc.perform(put("/usuarios/1")
                .header("X-Tenant-Id", "1")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(usuarioRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value(usuarioRequest.getEmail()));
    }
}
