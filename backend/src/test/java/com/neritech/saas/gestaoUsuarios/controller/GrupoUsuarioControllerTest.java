package com.neritech.saas.gestaoUsuarios.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioRequest;
import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioResponse;
import com.neritech.saas.gestaoUsuarios.service.GrupoUsuarioService;
import com.neritech.saas.security.JwtAuthenticationFilter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Set;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestPropertySource(properties = "neritech.tenancy.web.enabled=false")
@WebMvcTest(GrupoUsuarioController.class)
@AutoConfigureMockMvc(addFilters = false)
class GrupoUsuarioControllerTest {
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @MockBean private com.neritech.saas.portalCliente.auth.PortalAuthService portalAuthService;
    @MockBean private GrupoUsuarioService servico;
    @MockBean private JwtAuthenticationFilter jwtAuthenticationFilter;

    @Test
    void listaGruposDaEmpresa() throws Exception {
        var grupo = new GrupoUsuarioResponse(1L, 1L, "ADMINISTRADOR", "ADMINISTRADOR",
                true, true, 1, Set.of(), null, 0);
        when(servico.buscar(any(), any(), any())).thenReturn(new PageImpl<>(List.of(grupo)));

        mvc.perform(get("/v1/grupos-usuarios").param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].nome").value("ADMINISTRADOR"));
    }

    @Test
    void criaGrupoComPermissoesSelecionadas() throws Exception {
        var resposta = new GrupoUsuarioResponse(2L, 1L, "MECANICO", "MECANICO",
                false, true, 0, Set.of(), null, 0);
        when(servico.criar(any(GrupoUsuarioRequest.class))).thenReturn(resposta);

        mvc.perform(post("/v1/grupos-usuarios")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(new GrupoUsuarioRequest("MECANICO", null, true, Set.of(10002L), null))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.nome").value("MECANICO"));
    }
}
