package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.produtoServico.controller.GrupoPecaController;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class GrupoPecaControllerTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final GrupoPecaController controller = new GrupoPecaController(jdbc, mock(UsuarioRepository.class), new ObjectMapper());

    @AfterEach void limparTenant() { TenantContext.clear(); }

    @Test void consultaSemTenantNaoChegaAoBanco() {
        TenantContext.clear();
        ResponseStatusException erro = assertThrows(ResponseStatusException.class, () -> controller.listar(null, true));
        assertEquals(HttpStatus.FORBIDDEN, erro.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void descricaoObrigatoriaAntesDeConsultarBanco() {
        TenantContext.setCurrentTenant(7L);
        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> controller.criar(new GrupoPecaController.Entrada("  ", 4L, true, null, List.of())));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, erro.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void areaDeOutraEmpresaNaoPodeSerAssociada() {
        TenantContext.setCurrentTenant(7L);
        when(jdbc.queryForObject(contains("from departamentos_contabio where id=? and empresa_id=? and ativo=true"),
                eq(Integer.class), eq(4L), eq(7L))).thenReturn(0);

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> controller.criar(new GrupoPecaController.Entrada("Freios", 4L, true, null, List.of())));

        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, erro.getStatusCode());
        verify(jdbc, never()).update(contains("insert into grupos_pecas"), any(Object[].class));
    }

    @Test void grupoDuplicadoRejeitadoSemCriarRegistro() {
        TenantContext.setCurrentTenant(7L);
        when(jdbc.queryForObject(contains("from departamentos_contabio where id=? and empresa_id=? and ativo=true"),
                eq(Integer.class), eq(4L), eq(7L))).thenReturn(1);
        when(jdbc.queryForObject(contains("from grupos_pecas where empresa_id=? and lower(trim(descricao))"),
                eq(Integer.class), eq(7L), eq("Freios"), isNull(), isNull())).thenReturn(1);

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> controller.criar(new GrupoPecaController.Entrada("Freios", 4L, true, null, List.of())));

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());
        verify(jdbc, never()).update(contains("insert into grupos_pecas"), any(Object[].class));
    }

    @Test void grupoDeOutroTenantNaoPodeSerLidoNemExcluido() {
        TenantContext.setCurrentTenant(7L);
        when(jdbc.queryForObject(contains("select descricao from grupos_pecas where id=? and empresa_id=?"),
                eq(String.class), eq(55L), eq(7L))).thenThrow(new EmptyResultDataAccessException(1));

        ResponseStatusException erro = assertThrows(ResponseStatusException.class, () -> controller.excluir(55L));

        assertEquals(HttpStatus.NOT_FOUND, erro.getStatusCode());
        verify(jdbc, never()).update(contains("delete from grupos_pecas"), any(Object[].class));
    }
}
