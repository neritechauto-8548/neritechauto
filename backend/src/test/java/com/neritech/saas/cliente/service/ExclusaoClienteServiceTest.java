package com.neritech.saas.cliente.service;

import com.neritech.saas.cliente.repository.ClienteRepository;
import com.neritech.saas.cliente.repository.ContatoClienteRepository;
import com.neritech.saas.cliente.repository.DocumentoClienteRepository;
import com.neritech.saas.cliente.repository.EnderecoClienteRepository;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.veiculo.repository.VeiculoRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class ExclusaoClienteServiceTest {
    private final ClienteRepository clientes = mock(ClienteRepository.class);
    private final ContatoClienteRepository contatos = mock(ContatoClienteRepository.class);
    private final EnderecoClienteRepository enderecos = mock(EnderecoClienteRepository.class);
    private final DocumentoClienteRepository documentos = mock(DocumentoClienteRepository.class);
    private final VeiculoRepository veiculos = mock(VeiculoRepository.class);
    private final ClienteService servico = new ClienteService(clientes, contatos, enderecos, documentos, veiculos);

    @AfterEach
    void limparEmpresaAtual() {
        TenantContext.clear();
    }

    @Test
    void naoExcluiClienteComVeiculoVinculado() {
        TenantContext.setCurrentTenant(12L);
        when(clientes.existsByIdScoped(5L)).thenReturn(true);
        when(veiculos.existePorClienteNoEscopo(5L)).thenReturn(true);

        assertThatThrownBy(() -> servico.delete(5L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(erro -> assertThat(((ResponseStatusException) erro).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));

        verify(clientes, never()).deleteByIdScoped(5L);
        verifyNoInteractions(contatos, enderecos, documentos);
    }

    @Test
    void removeDadosPropriosEClienteSemVinculos() {
        TenantContext.setCurrentTenant(12L);
        when(clientes.existsByIdScoped(5L)).thenReturn(true);
        when(veiculos.existePorClienteNoEscopo(5L)).thenReturn(false);
        when(clientes.deleteByIdScoped(5L)).thenReturn(1);

        servico.delete(5L);

        verify(contatos).deleteByClienteIdScoped(5L);
        verify(enderecos).deleteByClienteIdScoped(5L);
        verify(documentos).excluirPorClienteNoEscopo(5L);
        verify(clientes).deleteByIdScoped(5L);
        verify(veiculos, never()).deleteByClienteIdScoped(anyLong());
    }
}
