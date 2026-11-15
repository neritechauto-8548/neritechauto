package com.neritech.saas.veiculo;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.veiculo.controller.VeiculoController;
import com.neritech.saas.veiculo.service.ArmazenamentoFotoVeiculo;
import com.neritech.saas.veiculo.service.VeiculoService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class VeiculoFotoControllerTest {
    private final VeiculoService veiculos = mock(VeiculoService.class);
    private final ArmazenamentoFotoVeiculo fotos = mock(ArmazenamentoFotoVeiculo.class);
    private final VeiculoController controlador = new VeiculoController(veiculos, fotos);

    @AfterEach
    void limparEmpresa() {
        TenantContext.clear();
    }

    @Test
    void veiculoSemFotoRetornaSemConteudo() throws Exception {
        TenantContext.setCurrentTenant(12L);

        var resposta = controlador.obterFoto(8L);

        assertThat(resposta.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(resposta.getBody()).isNull();
        verify(veiculos).findById(8L);
        verify(fotos).existe(12L, 8L);
        verify(fotos, never()).carregar(anyLong(), anyLong());
    }

    @Test
    void veiculoComFotoRetornaImagem() throws Exception {
        TenantContext.setCurrentTenant(12L);
        byte[] conteudo = new byte[] {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10};
        when(fotos.existe(12L, 8L)).thenReturn(true);
        when(fotos.carregar(12L, 8L)).thenReturn(new ByteArrayResource(conteudo));

        var resposta = controlador.obterFoto(8L);

        assertThat(resposta.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resposta.getBody().getInputStream().readAllBytes()).isEqualTo(conteudo);
    }

    @Test
    void veiculoInexistenteContinuaRetornandoNaoEncontrado() {
        TenantContext.setCurrentTenant(12L);
        when(veiculos.findById(8L)).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));

        assertThatThrownBy(() -> controlador.obterFoto(8L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(erro -> assertThat(((ResponseStatusException) erro).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
        verifyNoInteractions(fotos);
    }
}
