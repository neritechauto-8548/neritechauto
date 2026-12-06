package com.neritech.saas.empresa;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.dto.EmpresaRequest;
import com.neritech.saas.empresa.mapper.EmpresaMapper;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.empresa.service.EmpresaAlteracaoService;
import com.neritech.saas.empresa.service.EmpresaService;
import com.neritech.saas.empresa.service.StatusOSProvisioner;
import com.neritech.saas.produtoServico.repository.CategoriaProdutoRepository;
import com.neritech.saas.produtoServico.repository.UnidadeMedidaRepository;
import com.neritech.saas.trial.service.ElegibilidadeTesteService;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class EmpresaPrincipalProtecaoTest {
    private EmpresaRepository empresas;
    private EmpresaService service;

    @BeforeEach
    void setUp() {
        TenantContext.setCurrentTenant(12L);
        empresas = mock(EmpresaRepository.class);
        service = new EmpresaService(empresas, mock(AssinaturaEmpresaRepository.class),
                mock(PlanoAssinaturaRepository.class), mock(UnidadeMedidaRepository.class),
                mock(CategoriaProdutoRepository.class), mock(EmpresaAlteracaoService.class),
                mock(ElegibilidadeTesteService.class), mock(StatusOSProvisioner.class));
    }

    @AfterEach
    void limparTenant() {
        TenantContext.clear();
    }

    @Test
    void atualizacaoGenericaRejeitaInativacaoMesmoSemInterface() {
        when(empresas.bloquearCadastro(12L)).thenReturn(Optional.of(matriz()));
        EmpresaRequest request = new EmpresaRequest();
        request.setAtivo(false);

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.atualizarDadosGerais(12L, 0, request));

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());
    }

    @Test
    void atualizacaoGenericaRejeitaTransformarMatrizEmFilial() {
        when(empresas.bloquearCadastro(12L)).thenReturn(Optional.of(matriz()));
        EmpresaRequest request = new EmpresaRequest();
        request.setEmpresaPrincipal(false);

        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.atualizarDadosGerais(12L, 0, request));

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());
    }

    @Test
    void mapperGenericoIgnoraStatusEHieraquiaMesmoComPayloadManual() {
        Empresa matriz = matriz();
        EmpresaRequest request = new EmpresaRequest();
        request.setAtivo(false);
        request.setEmpresaPrincipal(false);

        EmpresaMapper.updateEntity(matriz, request);

        assertEquals(true, matriz.getAtivo());
        assertEquals(true, matriz.getEmpresaPrincipal());
    }

    @Test
    void mapperDeCriacaoMantemNovasEmpresasComoMatrizAtiva() {
        EmpresaRequest request = new EmpresaRequest();
        request.setAtivo(false);
        request.setEmpresaPrincipal(false);

        Empresa nova = EmpresaMapper.toEntity(request);

        assertEquals(true, nova.getAtivo());
        assertEquals(true, nova.getEmpresaPrincipal());
    }

    @Test
    void deleteNaoRemoveMatriz() {
        when(empresas.bloquearCadastro(12L)).thenReturn(Optional.of(matriz()));

        ResponseStatusException erro = assertThrows(ResponseStatusException.class, () -> service.delete(12L));

        assertEquals(HttpStatus.CONFLICT, erro.getStatusCode());
        assertTrue(erro.getReason().contains("não pode ser excluída"));
        verify(empresas, never()).deleteById(12L);
    }

    private static Empresa matriz() {
        Empresa matriz = new Empresa();
        matriz.setId(12L);
        matriz.setEmpresaPrincipal(true);
        matriz.setAtivo(true);
        matriz.setNomeFantasia("Matriz");
        matriz.setRazaoSocial("Matriz Ltda");
        matriz.setCnpj("11222333000181");
        return matriz;
    }
}
