package com.neritech.saas.empresa;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.domain.Seguradora;
import com.neritech.saas.empresa.dto.SeguradoraRequest;
import com.neritech.saas.empresa.repository.SeguradoraRepository;
import com.neritech.saas.empresa.service.SeguradoraService;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SeguradoraServiceTest {
    private final SeguradoraRepository repositorio = mock(SeguradoraRepository.class);
    private final OrdemServicoRepository ordens = mock(OrdemServicoRepository.class);
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final SeguradoraService servico = new SeguradoraService(
        repositorio, ordens, jdbc, usuarios, new ObjectMapper());

    @AfterEach void limparContexto() {
        TenantContext.clear();
        SecurityContextHolder.clearContext();
    }

    @Test void excluiSeguradoraSemVinculosERegistraAuditoria() {
        TenantContext.setCurrentTenant(7L);
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("teste@empresa.com", "senha", java.util.List.of()));
        Seguradora seguradora = novaSeguradora();
        Usuario usuario = mock(Usuario.class);
        when(usuario.getId()).thenReturn(3L);
        when(repositorio.findByIdAndEmpresaId(11L, 7L)).thenReturn(Optional.of(seguradora));
        when(jdbc.queryForObject(anyString(), eq(Long.class), eq(7L), eq(11L))).thenReturn(0L);
        when(usuarios.findByEmailIgnoreCaseAndEmpresaId("teste@empresa.com", 7L))
            .thenReturn(Optional.of(usuario));

        servico.excluir(11L);

        verify(jdbc).update(contains("'DELETE'"), any(Object[].class));
        verify(repositorio).delete(seguradora);
        verify(repositorio).flush();
    }

    @Test void impedeExclusaoDeSeguradoraVinculadaEPreservaRegistro() {
        TenantContext.setCurrentTenant(7L);
        Seguradora seguradora = novaSeguradora();
        when(repositorio.findByIdAndEmpresaId(11L, 7L)).thenReturn(Optional.of(seguradora));
        when(jdbc.queryForObject(anyString(), eq(Long.class), eq(7L), eq(11L))).thenReturn(1L);

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
            () -> servico.excluir(11L));

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());
        verify(repositorio, never()).delete(any(Seguradora.class));
        verify(usuarios, never()).findByEmailIgnoreCaseAndEmpresaId(anyString(), anyLong());
    }

    @Test void validaUfOpcionalECidadeSemUf() {
        try (var fabrica = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
            var validador = fabrica.getValidator();
            assertTrue(validador.validate(request("", "")).isEmpty());
            assertTrue(validador.validate(request("SP", "São Paulo")).isEmpty());
            assertFalse(validador.validate(request("XX", "")).isEmpty());
            assertFalse(validador.validate(request("", "São Paulo")).isEmpty());
        }
    }

    @Test void rejeitaCaracterInvalidoNoCnpjSemNormalizarParaDocumentoValido() {
        TenantContext.setCurrentTenant(7L);
        var entrada = new SeguradoraRequest("11@222333000181", "Seguradora", null, null,
                null, null, null, null, null, null, null, false, true);
        var erro = assertThrows(ResponseStatusException.class, () -> servico.criar(entrada));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, erro.getStatusCode());
        verify(repositorio, never()).saveAndFlush(any());
    }

    private SeguradoraRequest request(String uf, String cidade) {
        return new SeguradoraRequest("11222333000181", "Seguradora", "", "", "", "",
                "", null, "", uf, cidade, false, true);
    }

    private Seguradora novaSeguradora() {
        Seguradora seguradora = new Seguradora();
        seguradora.setId(11L);
        seguradora.setEmpresaId(7L);
        seguradora.setCnpj("11222333000181");
        seguradora.setRazaoSocial("Seguradora Teste");
        seguradora.setVersao(0);
        seguradora.setAtivo(true);
        return seguradora;
    }
}
