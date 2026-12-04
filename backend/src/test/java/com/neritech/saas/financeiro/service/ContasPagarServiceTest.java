package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.mapper.ContasPagarMapper;
import com.neritech.saas.financeiro.domain.ContasPagar;
import com.neritech.saas.financeiro.domain.FluxoCaixa;
import com.neritech.saas.financeiro.domain.enums.StatusTitulo;
import com.neritech.saas.financeiro.domain.enums.TipoMovimentacao;
import com.neritech.saas.financeiro.repository.ContasPagarRepository;
import com.neritech.saas.financeiro.repository.FluxoCaixaRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ContasPagarServiceTest {

    @Mock
    private ContasPagarRepository repository;

    @Mock
    private ContasPagarMapper mapper;

    @Mock
    private FluxoCaixaRepository fluxoCaixaRepository;

    @Mock
    private FechamentoCaixaService fechamentoCaixaService;

    @InjectMocks
    private ContasPagarService service;

    @Test
    void usaListagemPaginadaSemFiltroQuandoDatasEstaoAusentes() {
        Pageable pageable = PageRequest.of(0, 25);
        when(repository.findByEmpresaId(7L, pageable)).thenReturn(Page.empty(pageable));

        assertEquals(0, service.findAll(7L, null, null, pageable).getTotalElements());

        verify(repository).findByEmpresaId(7L, pageable);
    }

    @Test
    void aplicaIntervaloInclusivoQuandoAsDuasDatasEstaoInformadas() {
        Pageable pageable = PageRequest.of(1, 100);
        LocalDate inicio = LocalDate.of(2026, 12, 1);
        LocalDate fim = LocalDate.of(2026, 12, 31);
        when(repository.findByEmpresaIdAndDataVencimentoBetween(7L, inicio, fim, pageable))
                .thenReturn(Page.empty(pageable));

        assertEquals(0, service.findAll(7L, inicio, fim, pageable).getTotalElements());

        verify(repository).findByEmpresaIdAndDataVencimentoBetween(7L, inicio, fim, pageable);
    }

    @Test
    void suportaFiltroComSomenteLimiteInicial() {
        Pageable pageable = PageRequest.of(0, 100);
        LocalDate inicio = LocalDate.of(2026, 12, 1);
        when(repository.findByEmpresaIdAndDataVencimentoGreaterThanEqual(7L, inicio, pageable))
                .thenReturn(Page.empty(pageable));

        assertEquals(0, service.findAll(7L, inicio, null, pageable).getTotalElements());

        verify(repository).findByEmpresaIdAndDataVencimentoGreaterThanEqual(7L, inicio, pageable);
    }

    @Test
    void suportaFiltroComSomenteLimiteFinal() {
        Pageable pageable = PageRequest.of(0, 100);
        LocalDate fim = LocalDate.of(2026, 12, 31);
        when(repository.findByEmpresaIdAndDataVencimentoLessThanEqual(7L, fim, pageable))
                .thenReturn(Page.empty(pageable));

        assertEquals(0, service.findAll(7L, null, fim, pageable).getTotalElements());

        verify(repository).findByEmpresaIdAndDataVencimentoLessThanEqual(7L, fim, pageable);
    }

    @Test
    void quitarAtualizaSaldoERegistraSaidaNoFluxoDeCaixa() {
        ContasPagar conta = new ContasPagar();
        conta.setId(41L);
        conta.setEmpresaId(7L);
        conta.setStatus(StatusTitulo.ABERTO);
        conta.setDescricao("Despesa QA");
        conta.setDataEmissao(LocalDate.now());
        conta.setValorNominal(new BigDecimal("100.00"));
        conta.setValorPago(new BigDecimal("25.00"));
        conta.setValorPendente(new BigDecimal("75.00"));
        when(repository.findByIdAndEmpresaId(41L, 7L)).thenReturn(Optional.of(conta));
        when(repository.save(conta)).thenReturn(conta);
        when(fluxoCaixaRepository.findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(7L, 41L, TipoMovimentacao.SAIDA))
                .thenReturn(Optional.empty());

        service.quitar(41L, 7L);

        assertEquals(StatusTitulo.PAGO, conta.getStatus());
        assertEquals(new BigDecimal("100.00"), conta.getValorPago());
        assertEquals(BigDecimal.ZERO, conta.getValorPendente());
        assertEquals(LocalDate.now(), conta.getDataPagamento());
        verify(fechamentoCaixaService).validarCaixaAberto(7L, LocalDate.now());
        verify(repository).save(conta);
        org.mockito.ArgumentCaptor<FluxoCaixa> movimento = org.mockito.ArgumentCaptor.forClass(FluxoCaixa.class);
        verify(fluxoCaixaRepository).save(movimento.capture());
        assertEquals(new BigDecimal("100.00"), movimento.getValue().getValor());
        assertEquals(41L, movimento.getValue().getDocumentoId());
        assertEquals(TipoMovimentacao.SAIDA, movimento.getValue().getTipoMovimentacao());
    }

    @Test
    void impedeExcluirDespesaComPagamentoRegistrado() {
        ContasPagar conta = new ContasPagar();
        conta.setId(42L);
        conta.setEmpresaId(7L);
        conta.setStatus(StatusTitulo.ABERTO);
        conta.setValorPago(new BigDecimal("10.00"));
        when(repository.findByIdAndEmpresaId(42L, 7L)).thenReturn(Optional.of(conta));

        assertThrows(IllegalStateException.class, () -> service.delete(42L, 7L));

        verify(repository, never()).delete(conta);
        verify(fluxoCaixaRepository, never()).findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(
                anyLong(), anyLong(), any());
    }
}
