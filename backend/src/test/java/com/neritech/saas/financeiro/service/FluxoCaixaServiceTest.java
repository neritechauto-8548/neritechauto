package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.ContaBancaria;
import com.neritech.saas.financeiro.domain.FluxoCaixa;
import com.neritech.saas.financeiro.domain.enums.TipoMovimentacao;
import com.neritech.saas.financeiro.dto.FluxoCaixaRequest;
import com.neritech.saas.financeiro.dto.EstornoFluxoCaixaRequest;
import com.neritech.saas.financeiro.mapper.FluxoCaixaMapper;
import com.neritech.saas.financeiro.repository.*;
import com.neritech.saas.empresa.repository.DepartamentoContabioRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doThrow;

@ExtendWith(MockitoExtension.class)
class FluxoCaixaServiceTest {

    @Mock private FluxoCaixaRepository repository;
    @Mock private ContaBancariaRepository contaBancariaRepository;
    @Mock private DepartamentoContabioRepository departamentoContabioRepository;
    @Mock private FluxoCaixaMapper mapper;
    @Mock private ContasPagarRepository contasPagarRepository;
    @Mock private ContasReceberRepository contasReceberRepository;
    @Mock private FechamentoCaixaService fechamentoCaixaService;
    @Mock private PlanoContaRepository planoContaRepository;
    @Mock private TipoDocumentoFinanceiroRepository tipoDocumentoRepository;
    @Mock private JdbcTemplate jdbc;

    @InjectMocks private FluxoCaixaService service;

    @Test
    void rejeitaValorNaoPositivoAntesDeAcessarPersistencia() {
        FluxoCaixaRequest request = request(BigDecimal.ZERO, 1L, null, BigDecimal.ZERO);

        assertThrows(IllegalArgumentException.class, () -> service.create(1L, 2L, request));

        verify(repository, never()).save(any());
        verify(fechamentoCaixaService, never()).validarCaixaAberto(any(), any());
    }

    @Test
    void rejeitaTarifaNegativaAntesDeAcessarPersistencia() {
        FluxoCaixaRequest request = request(new BigDecimal("10.00"), null, null, new BigDecimal("-0.01"));

        assertThrows(IllegalArgumentException.class, () -> service.create(7L, 2L, request));

        verify(repository, never()).save(any());
    }

    @Test
    void rejeitaPrecisaoAcimaDeDuasCasasAntesDeAcessarPersistencia() {
        FluxoCaixaRequest request = request(new BigDecimal("10.001"), null, null, BigDecimal.ZERO);

        assertThrows(IllegalArgumentException.class, () -> service.create(7L, 2L, request));

        verify(repository, never()).save(any());
    }

    @Test
    void rejeitaFuncionarioDeOutraEmpresaSemPersistir() {
        FluxoCaixaRequest request = request(new BigDecimal("10.00"), null, null, BigDecimal.ZERO, 88L);
        when(mapper.toEntity(request)).thenReturn(new FluxoCaixa());

        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> service.create(7L, 2L, request));

        verify(repository, never()).save(any());
    }

    @Test
    void rejeitaClienteDeOutraEmpresaSemPersistir() {
        FluxoCaixaRequest request = requestBeneficiario(88L, null);
        when(mapper.toEntity(request)).thenReturn(new FluxoCaixa());
        when(jdbc.queryForObject(anyString(), eq(Boolean.class), eq(88L), eq(7L))).thenReturn(false);

        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> service.create(7L, 2L, request));

        verify(repository, never()).save(any());
    }

    @Test
    void rejeitaFornecedorDeOutraEmpresaSemPersistir() {
        FluxoCaixaRequest request = requestBeneficiario(null, 88L);
        when(mapper.toEntity(request)).thenReturn(new FluxoCaixa());
        when(jdbc.queryForObject(anyString(), eq(Boolean.class), eq(88L), eq(7L))).thenReturn(false);

        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> service.create(7L, 2L, request));

        verify(repository, never()).save(any());
    }

    @Test
    void bloqueiaCriacaoNoPeriodoFechadoSemPersistir() {
        LocalDate fechada = LocalDate.now().minusDays(1);
        FluxoCaixaRequest request = new FluxoCaixaRequest(fechada, "QA fechado", TipoMovimentacao.ENTRADA,
                new BigDecimal("10.00"), null, null, null, null, null, null, null, null, null, null,
                BigDecimal.ZERO, null, null, null, null, null);
        doThrow(new IllegalStateException("Período fechado"))
                .when(fechamentoCaixaService).validarCaixaAberto(7L, fechada);

        assertThrows(IllegalStateException.class, () -> service.create(7L, 2L, request));

        verify(repository, never()).save(any());
    }

    @Test
    void bloqueiaEdicaoNoPeriodoFechadoSemPersistir() {
        LocalDate fechada = LocalDate.now().minusDays(1);
        FluxoCaixa existente = new FluxoCaixa();
        existente.setEmpresaId(7L);
        existente.setDataMovimentacao(fechada);
        when(repository.findByIdAndEmpresaId(10L, 7L)).thenReturn(Optional.of(existente));
        doThrow(new IllegalStateException("Período fechado"))
                .when(fechamentoCaixaService).validarCaixaAberto(7L, fechada);

        assertThrows(IllegalStateException.class, () -> service.update(10L, 7L,
                request(new BigDecimal("10.00"), null, null, BigDecimal.ZERO)));

        verify(repository, never()).save(any());
    }

    @Test
    void bloqueiaEstornoNoPeriodoFechadoSemPersistir() {
        LocalDate fechada = LocalDate.now().minusDays(1);
        FluxoCaixa existente = new FluxoCaixa();
        existente.setEmpresaId(7L);
        when(repository.findByIdAndEmpresaIdAndEstornadoFalse(10L, 7L)).thenReturn(Optional.of(existente));
        doThrow(new IllegalStateException("Período fechado"))
                .when(fechamentoCaixaService).validarCaixaAberto(7L, fechada);

        assertThrows(IllegalStateException.class, () -> service.estornar(10L, 7L, 2L,
                new EstornoFluxoCaixaRequest(1L, fechada)));

        verify(repository, never()).save(any());
        verify(planoContaRepository, never()).findByIdAndEmpresaId(any(), any());
    }

    @Test
    void rejeitaTransferenciaEntreAMesmaContaSemCriarNenhumaPerna() {
        FluxoCaixaRequest request = request(new BigDecimal("10.00"), 1L, 1L, BigDecimal.ZERO);
        when(mapper.toEntity(request)).thenReturn(new FluxoCaixa());
        when(contaBancariaRepository.findByIdAndEmpresaId(1L, 7L)).thenReturn(Optional.of(new ContaBancaria()));

        assertThrows(IllegalArgumentException.class, () -> service.create(7L, 2L, request));

        verify(repository, never()).save(any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"transferencia-id", "transferencia-tipo", "estornado", "estorno", "conciliado", "conciliacao", "titulo"})
    void naoPermiteEditarMovimentoBloqueado(String motivo) {
        FluxoCaixa existente = new FluxoCaixa();
        existente.setEmpresaId(7L);
        existente.setDataMovimentacao(LocalDate.now());
        switch (motivo) {
            case "transferencia-id" -> existente.setTransferenciaId(90L);
            case "transferencia-tipo" -> existente.setTipoMovimentacao(TipoMovimentacao.TRANSFERENCIA);
            case "estornado" -> existente.setEstornado(true);
            case "estorno" -> existente.setEstornoDe(new FluxoCaixa());
            case "conciliado" -> existente.setConciliado(true);
            case "conciliacao" -> existente.setDataConciliacao(LocalDateTime.now());
            case "titulo" -> existente.setDocumentoId(77L);
            default -> throw new IllegalArgumentException("Motivo de bloqueio desconhecido: " + motivo);
        }
        when(repository.findByIdAndEmpresaId(10L, 7L)).thenReturn(Optional.of(existente));

        assertThrows(IllegalStateException.class, () -> service.update(10L, 7L,
                request(new BigDecimal("10.00"), 1L, null, BigDecimal.ZERO)));

        verify(repository, never()).save(any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"conta-origem", "conta-destino", "plano-contas", "tipo-documento"})
    void rejeitaReferenciaFinanceiraDeOutraEmpresaSemPersistir(String referencia) {
        Long conta = "conta-origem".equals(referencia) || "conta-destino".equals(referencia) ? 51L : null;
        Long destino = "conta-destino".equals(referencia) ? 52L : null;
        Long plano = "plano-contas".equals(referencia) ? 53L : null;
        Long tipoDocumento = "tipo-documento".equals(referencia) ? 54L : null;
        FluxoCaixaRequest request = new FluxoCaixaRequest(LocalDate.now(), "Referência QA", TipoMovimentacao.SAIDA,
                new BigDecimal("10.00"), null, conta, null, plano, null, null, null, tipoDocumento,
                "FINANCEIRO", null, BigDecimal.ZERO, destino, null, null, null, null);
        when(mapper.toEntity(request)).thenReturn(new FluxoCaixa());
        if ("conta-destino".equals(referencia)) {
            when(contaBancariaRepository.findByIdAndEmpresaId(51L, 7L)).thenReturn(Optional.of(new ContaBancaria()));
        }

        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> service.create(7L, 2L, request));

        verify(repository, never()).save(any());
    }

    @Test
    void naoPermiteExcluirUmaPernaDeTransferencia() {
        FluxoCaixa existente = new FluxoCaixa();
        existente.setEmpresaId(7L);
        existente.setTransferenciaId(90L);
        existente.setDataMovimentacao(LocalDate.now());
        when(repository.findByIdAndEmpresaId(10L, 7L)).thenReturn(Optional.of(existente));

        assertThrows(IllegalStateException.class, () -> service.delete(10L, 7L));

        verify(repository, never()).delete(any(FluxoCaixa.class));
    }

    private FluxoCaixaRequest request(BigDecimal valor, Long contaId, Long contaDestinoId, BigDecimal tarifa) {
        return request(valor, contaId, contaDestinoId, tarifa, null);
    }

    private FluxoCaixaRequest request(BigDecimal valor, Long contaId, Long contaDestinoId, BigDecimal tarifa, Long funcionarioId) {
        return new FluxoCaixaRequest(LocalDate.now(), "Lançamento QA", TipoMovimentacao.SAIDA, valor,
                null, contaId, null, null, null, null, null, null, "FINANCEIRO", null,
                tarifa, contaDestinoId, funcionarioId, null, null, null);
    }

    private FluxoCaixaRequest requestBeneficiario(Long clienteId, Long fornecedorId) {
        return new FluxoCaixaRequest(LocalDate.now(), "Lançamento QA favorecido", TipoMovimentacao.ENTRADA,
                new BigDecimal("10.00"), null, null, null, null, null, null, null, null, "FINANCEIRO", null,
                BigDecimal.ZERO, null, null, clienteId, fornecedorId, null);
    }
}
