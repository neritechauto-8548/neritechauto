package com.neritech.saas.agendamento;

import com.neritech.saas.agendamento.domain.Agendamento;
import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import com.neritech.saas.agendamento.mapper.AgendamentoMapper;
import com.neritech.saas.agendamento.repository.AgendamentoRepository;
import com.neritech.saas.agendamento.repository.TipoAgendamentoRepository;
import com.neritech.saas.agendamento.service.AgendamentoService;
import com.neritech.saas.common.tenancy.TenantContext;
import jakarta.persistence.EntityNotFoundException;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AgendamentoCancelamentoServiceTest {
    @Mock AgendamentoRepository repository;
    @Mock TipoAgendamentoRepository tipos;
    @Mock AgendamentoMapper mapper;
    @Mock JdbcTemplate jdbc;
    @InjectMocks AgendamentoService service;

    @BeforeEach
    void prepararTenant() {
        TenantContext.setCurrentTenant(12L);
        when(jdbc.queryForObject(anyString(), eq(Long.class), eq(12L))).thenReturn(12L);
    }

    @AfterEach
    void limparTenant() {
        TenantContext.clear();
    }

    @ParameterizedTest
    @EnumSource(value = StatusAgendamento.class, names = {"AGENDADO", "CONFIRMADO", "REAGENDADO"})
    void cancelaComStatusElegivelEPreservaRegistro(StatusAgendamento status) {
        Agendamento existente = agendamento(12L, status);
        when(repository.findByIdAndEmpresaId(41L, 12L)).thenReturn(Optional.of(existente));
        when(repository.save(existente)).thenReturn(existente);

        service.cancelar(41L);

        assertThat(existente.getStatus()).isEqualTo(StatusAgendamento.CANCELADO);
        verify(repository).save(existente);
        verify(repository, never()).delete(any());
    }

    @Test
    void rejeitaCancelamentoDeEstadoTerminalSemAlterarRegistro() {
        Agendamento existente = agendamento(12L, StatusAgendamento.CONCLUIDO);
        when(repository.findByIdAndEmpresaId(41L, 12L)).thenReturn(Optional.of(existente));

        assertThatThrownBy(() -> service.cancelar(41L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatusCode().value()).isEqualTo(409));

        assertThat(existente.getStatus()).isEqualTo(StatusAgendamento.CONCLUIDO);
        verify(repository, never()).save(any());
        verify(repository, never()).delete(any());
    }

    @Test
    void naoEncontraAgendamentoDeOutroTenant() {
        when(repository.findByIdAndEmpresaId(41L, 12L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.cancelar(41L)).isInstanceOf(EntityNotFoundException.class);

        verify(repository, never()).save(any());
        verify(repository, never()).delete(any());
    }

    private static Agendamento agendamento(Long tenant, StatusAgendamento status) {
        Agendamento agendamento = new Agendamento();
        agendamento.setEmpresaId(tenant);
        agendamento.setStatus(status);
        return agendamento;
    }
}
