package com.neritech.saas.produtoServico;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.exc.UnrecognizedPropertyException;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.config.JacksonConfig;
import com.neritech.saas.empresa.service.DepartamentoContabioService;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.importacoes.service.ImportacaoExecucaoService;
import com.neritech.saas.produtoServico.controller.RecursosReferenciaController;
import com.neritech.saas.produtoServico.service.ServicoService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Contratos de segurança e validação sem substituir os testes de integração com PostgreSQL.
 */
class RecursosReferenciaControllerTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final ImportacaoExecucaoService importacoes = mock(ImportacaoExecucaoService.class);
    private final RecursosReferenciaController controller = new RecursosReferenciaController(
        jdbc, mock(ServicoService.class), mock(DepartamentoContabioService.class),
        usuarios, new ObjectMapper(), importacoes);

    @AfterEach void limparTenant() { TenantContext.clear(); SecurityContextHolder.clearContext(); }

    @Test void listagemDeAcessoriosSemTenantNaoChegaAoBanco() {
        TenantContext.clear();
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> controller.listarAcessorios(null, null, null));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void listagemDeAreasSemTenantNaoChegaAoBanco() {
        TenantContext.clear();
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> controller.listarAreas(null, null));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void desserializadorDaAplicacaoRejeitaIdNaoDeclaradoNoDtoDeCriacao() {
        ObjectMapper desserializador = new JacksonConfig().objectMapper();
        String corpo = """
            {"id":0,"descricao":"dfdsfsdsd","ativo":true,"versao":0,"subareas":[]}
            """;

        assertThrows(UnrecognizedPropertyException.class,
            () -> desserializador.readValue(corpo, RecursosReferenciaController.AreaInput.class));
    }

    @Test void precosEmLoteNaoPodemExecutarSemTenant() {
        TenantContext.clear();
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> controller.precosEmLote(new RecursosReferenciaController.EntradaPrecosLote(
                "SOMAR_VALOR", new BigDecimal("10.00"), null, null)));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void empresasDePrecoFicamLimitadasAoTenantAutenticado() {
        TenantContext.setCurrentTenant(7L);
        when(jdbc.query(anyString(), any(RowMapper.class), eq(7L)))
            .thenReturn(List.of(new RecursosReferenciaController.EmpresaPreco(7L, "NERITECH AUTO")));

        var empresas = controller.listarEmpresasPreco();

        assertEquals(List.of(new RecursosReferenciaController.EmpresaPreco(7L, "NERITECH AUTO")), empresas);
        verify(jdbc).query(contains("from empresa where id=?"), any(RowMapper.class), eq(7L));
    }

    @Test void operacaoDeLoteDesconhecidaRejeitada() {
        TenantContext.setCurrentTenant(7L);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> controller.precosEmLote(new RecursosReferenciaController.EntradaPrecosLote(
                "MULTIPLICAR", BigDecimal.ONE, null, java.util.List.of(7L))));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void importacaoRecusaAreaQueExisteSomenteDesativada() {
        TenantContext.setCurrentTenant(7L);
        when(jdbc.queryForList(anyString(), eq(7L), eq("Oficina")))
            .thenReturn(List.of(Map.of("id", 14L, "ativo", false)));
        var entrada = new RecursosReferenciaController.EntradaImportacaoServicos(
            List.of(new RecursosReferenciaController.LinhaImportacaoServico(
                "SRV001", "Revisão", "Oficina", "", "Hr", BigDecimal.ONE, null)), List.of());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> controller.importarServicos(entrada, "servicos-sinteticos.csv"));

        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.getStatusCode());
        verify(jdbc, never()).update(anyString(), any(Object[].class));
    }

    @Test void nomeDeAcessorioVazioRejeitado() {
        TenantContext.setCurrentTenant(7L);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> controller.criarAcessorio(new RecursosReferenciaController.AcessorioInput(
                "   ", true, false, true, null, null)));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void nomeDeAcessorioDuplicadoRejeitado() {
        TenantContext.setCurrentTenant(7L);
        when(jdbc.queryForObject(anyString(), eq(Integer.class), eq(7L), eq("Estepe"), eq(-1L))).thenReturn(1);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> controller.criarAcessorio(new RecursosReferenciaController.AcessorioInput(
                "Estepe", true, false, true, null, null)));
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        verify(jdbc, never()).update(anyString(), any(Object[].class));
    }

    @Test void acessorioDeOutraEmpresaNaoPodeSerExcluido() {
        TenantContext.setCurrentTenant(7L);
        when(jdbc.queryForObject(anyString(), eq(String.class), eq(55L), eq(7L)))
            .thenThrow(new EmptyResultDataAccessException(1));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
            () -> controller.excluirAcessorio(55L));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        verify(jdbc, never()).update(anyString(), any(Object[].class));
    }

    @Test void excluirAcessorioRemoveRegistroEGravaAuditoria() {
        TenantContext.setCurrentTenant(7L);
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("teste@empresa.com", "senha"));
        Usuario usuario = mock(Usuario.class);
        when(usuario.getId()).thenReturn(3L);
        when(usuarios.findByEmailIgnoreCaseAndEmpresaId("teste@empresa.com", 7L))
            .thenReturn(java.util.Optional.of(usuario));
        when(jdbc.queryForObject(anyString(), eq(String.class), eq(55L), eq(7L))).thenReturn("Estepe");
        when(jdbc.update(contains("delete from acessorios_veiculo"), any(Object[].class))).thenReturn(1);

        controller.excluirAcessorio(55L);

        verify(jdbc).update(contains("delete from acessorios_veiculo"), any(Object[].class));
        verify(jdbc).update(contains("insert into logs_alteracoes"), any(Object[].class));
    }

    @Test void exclusaoDeServicoConsultaSomenteTabelasHistoricasAtuais() {
        TenantContext.setCurrentTenant(7L);
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("teste@empresa.com", "senha"));
        Usuario usuario = mock(Usuario.class);
        when(usuario.getId()).thenReturn(3L);
        when(usuarios.findByEmailIgnoreCaseAndEmpresaId("teste@empresa.com", 7L))
            .thenReturn(java.util.Optional.of(usuario));
        when(jdbc.queryForObject(contains("from servicos where id=? and empresa_id=?"),
            eq(Integer.class), eq(5L), eq(7L))).thenReturn(1);
        when(jdbc.queryForObject(contains("select nome from servicos where id=? and empresa_id=?"),
            eq(String.class), eq(5L), eq(7L))).thenReturn("Revisão");
        when(jdbc.queryForObject(startsWith("select (select count(*) from itens_os_servicos"),
            eq(Integer.class), eq(5L), eq(5L), eq(5L))).thenReturn(0);
        when(jdbc.update(startsWith("delete from servicos where id=? and empresa_id=?"),
            any(Object[].class))).thenReturn(1);

        assertDoesNotThrow(() -> controller.excluirServico(5L));

        org.mockito.ArgumentCaptor<String> consulta = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(jdbc).queryForObject(consulta.capture(), eq(Integer.class), eq(5L), eq(5L), eq(5L));
        assertFalse(consulta.getValue().contains("itens_cotacao"));
        verify(jdbc).update(startsWith("delete from servicos where id=? and empresa_id=?"), any(Object[].class));
    }
}
