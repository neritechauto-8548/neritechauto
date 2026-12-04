package com.neritech.saas.agendamento;

import com.neritech.saas.agendamento.domain.Agendamento;
import com.neritech.saas.agendamento.domain.enums.CanalAgendamento;
import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import com.neritech.saas.agendamento.mapper.AgendamentoMapper;
import com.neritech.saas.agendamento.dto.SolicitacaoAgendamentoResponse;
import com.neritech.saas.agendamento.repository.AgendamentoRepository;
import com.neritech.saas.agendamento.repository.TipoAgendamentoRepository;
import com.neritech.saas.agendamento.service.AgendamentoService;
import com.neritech.saas.common.tenancy.TenantContext;
import jakarta.persistence.EntityNotFoundException;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AgendamentoSolicitacoesServiceTest {
    @Mock AgendamentoRepository repository;
    @Mock TipoAgendamentoRepository tipos;
    @Mock AgendamentoMapper mapper;
    @Mock JdbcTemplate jdbc;
    @InjectMocks AgendamentoService service;

    @AfterEach void limparTenant() { TenantContext.clear(); }

    @Test void listaApenasCanaisDigitaisDoTenantAtual() {
        TenantContext.setCurrentTenant(12L);
        SolicitacaoAgendamentoResponse linha = new SolicitacaoAgendamentoResponse(
                41L, 12L, "Oficina QA", "AGD-QA-0041", 7L, "Cliente QA",
                null, null, null, null, null, null, null, null, "Revisão", null,
                StatusAgendamento.AGENDADO);
        when(repository.listarSolicitacoesDaEmpresa(
                12L, List.of(CanalAgendamento.SITE, CanalAgendamento.APP))).thenReturn(List.of(linha));

        assertThat(service.listarSolicitacoes()).containsExactly(linha);

        verify(repository).listarSolicitacoesDaEmpresa(
                12L, List.of(CanalAgendamento.SITE, CanalAgendamento.APP));
        verifyNoInteractions(jdbc);
    }

    @Test void recusaSolicitacaoPendenteEPersisteStatus() {
        TenantContext.setCurrentTenant(12L);
        Agendamento agendamento = solicitacao(12L, CanalAgendamento.SITE, StatusAgendamento.AGENDADO);
        when(repository.findByIdAndEmpresaId(41L, 12L)).thenReturn(Optional.of(agendamento));
        when(repository.save(agendamento)).thenReturn(agendamento);

        service.atualizarStatusSolicitacao(41L, StatusAgendamento.RECUSADO);

        assertThat(agendamento.getStatus()).isEqualTo(StatusAgendamento.RECUSADO);
        verify(repository).save(agendamento);
    }

    @Test void naoPermiteReprocessarSolicitacaoJaRecusada() {
        TenantContext.setCurrentTenant(12L);
        Agendamento agendamento = solicitacao(12L, CanalAgendamento.SITE, StatusAgendamento.RECUSADO);
        when(repository.findByIdAndEmpresaId(41L, 12L)).thenReturn(Optional.of(agendamento));

        assertThatThrownBy(() -> service.atualizarStatusSolicitacao(41L, StatusAgendamento.CONFIRMADO))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatusCode().value()).isEqualTo(409));
        verify(repository, never()).save(any());
    }

    @Test void canalInternoNaoPodeSerTratadoComoSolicitacaoDoCliente() {
        TenantContext.setCurrentTenant(12L);
        Agendamento agendamento = solicitacao(12L, CanalAgendamento.WHATSAPP, StatusAgendamento.AGENDADO);
        when(repository.findByIdAndEmpresaId(41L, 12L)).thenReturn(Optional.of(agendamento));

        assertThatThrownBy(() -> service.atualizarStatusSolicitacao(41L, StatusAgendamento.RECUSADO))
                .isInstanceOf(EntityNotFoundException.class);
        verify(repository, never()).save(any());
    }

    @Test void naoPermiteAlterarSolicitacaoDeOutraEmpresa() {
        TenantContext.setCurrentTenant(13L);

        assertThatThrownBy(() -> service.atualizarStatusSolicitacao(41L, StatusAgendamento.RECUSADO))
                .isInstanceOf(EntityNotFoundException.class);

        verify(repository).findByIdAndEmpresaId(41L, 13L);
        verify(repository, never()).save(any());
    }

    private static Agendamento solicitacao(Long empresaId, CanalAgendamento canal, StatusAgendamento status) {
        Agendamento agendamento = new Agendamento();
        agendamento.setEmpresaId(empresaId);
        agendamento.setCanalAgendamento(canal);
        agendamento.setStatus(status);
        return agendamento;
    }
}
