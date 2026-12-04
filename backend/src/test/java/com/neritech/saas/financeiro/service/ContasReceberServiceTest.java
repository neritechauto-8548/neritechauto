package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.ContasReceber;
import com.neritech.saas.financeiro.domain.RecebimentoTitulo;
import com.neritech.saas.financeiro.domain.enums.StatusTitulo;
import com.neritech.saas.financeiro.repository.ContasReceberRepository;
import com.neritech.saas.financeiro.repository.FluxoCaixaRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ContasReceberServiceTest {

    @Mock
    private ContasReceberRepository repository;

    @Mock
    private FluxoCaixaRepository fluxoCaixaRepository;

    @InjectMocks
    private ContasReceberService service;

    @Test
    void impedeExcluirTituloAbertoComRecebimentoParcialRegistrado() {
        ContasReceber conta = new ContasReceber();
        conta.setId(31L);
        conta.setEmpresaId(7L);
        conta.setStatus(StatusTitulo.ABERTO);
        conta.setValorPago(new BigDecimal("25.00"));
        conta.setRecebimentos(new ArrayList<>(java.util.List.of(new RecebimentoTitulo())));
        when(repository.findByIdAndEmpresaId(31L, 7L)).thenReturn(Optional.of(conta));

        assertThrows(IllegalStateException.class, () -> service.delete(31L, 7L));

        verify(repository, never()).delete(conta);
        verify(fluxoCaixaRepository, never()).findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(
                org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.any());
    }
}
