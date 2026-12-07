package com.neritech.saas.agendamento.repository;

import com.neritech.saas.agendamento.domain.Agendamento;
import com.neritech.saas.agendamento.domain.enums.CanalAgendamento;
import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import com.neritech.saas.agendamento.dto.SolicitacaoAgendamentoResponse;
import com.neritech.saas.agendamento.dto.AgendamentoCalendarioResponse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Collection;

/**
 * Repository para Agendamento
 */
@Repository
public interface AgendamentoRepository extends JpaRepository<Agendamento, Long> {

    List<Agendamento> findByEmpresaId(Long empresaId);

    @Query("""
            select new com.neritech.saas.agendamento.dto.AgendamentoCalendarioResponse(
                a.id, a.clienteId,
                coalesce(nullif(c.nomeCompleto, ''), nullif(c.nomeFantasia, ''), c.razaoSocial),
                a.veiculoId, tipo.nome, a.dataAgendamento, a.horaInicio, a.horaFim,
                a.mecanicoPreferidoId, a.mecanicoAlocadoId, responsavel.nomeCompleto,
                a.status, a.canalAgendamento, a.problemaRelatado)
            from Agendamento a
            left join com.neritech.saas.cliente.domain.Cliente c
                on c.id = a.clienteId and c.empresaId = a.empresaId
            left join a.tipoAgendamento tipo
            left join com.neritech.saas.rh.domain.Funcionario responsavel
                on responsavel.id = coalesce(a.mecanicoAlocadoId, a.mecanicoPreferidoId)
                and responsavel.empresaId = a.empresaId
            where a.empresaId = :empresaId
            order by a.dataAgendamento asc, a.horaInicio asc
            """)
    List<AgendamentoCalendarioResponse> listarParaCalendario(@Param("empresaId") Long empresaId);

    List<Agendamento> findByEmpresaIdAndCanalAgendamentoInOrderByDataAgendamentoAscHoraInicioAsc(
            Long empresaId, Collection<CanalAgendamento> canais);

    @Query("""
            select new com.neritech.saas.agendamento.dto.SolicitacaoAgendamentoResponse(
                a.id, a.empresaId,
                coalesce(nullif(e.nomeFantasia, ''), e.razaoSocial),
                a.numeroAgendamento, a.clienteId,
                coalesce(nullif(c.nomeCompleto, ''), nullif(c.nomeFantasia, ''), c.razaoSocial),
                a.veiculoId, v.placa,
                coalesce(nullif(v.marcaInformada, ''), marca.nome),
                coalesce(nullif(v.modeloInformado, ''), modelo.nome),
                a.dataAgendamento, a.horaInicio, a.horaFim,
                a.servicosSolicitados, a.problemaRelatado, a.observacoesCliente, a.status)
            from Agendamento a
            left join com.neritech.saas.empresa.domain.Empresa e on e.id = a.empresaId
            left join com.neritech.saas.cliente.domain.Cliente c
                on c.id = a.clienteId and c.empresaId = a.empresaId
            left join com.neritech.saas.veiculo.domain.Veiculo v
                on v.id = a.veiculoId and v.empresaId = a.empresaId
            left join v.marca marca
            left join v.modelo modelo
            where a.empresaId = :empresaId and a.canalAgendamento in :canais
            order by a.dataAgendamento asc, a.horaInicio asc
            """)
    List<SolicitacaoAgendamentoResponse> listarSolicitacoesDaEmpresa(
            @Param("empresaId") Long empresaId,
            @Param("canais") Collection<CanalAgendamento> canais);

    Optional<Agendamento> findByIdAndEmpresaId(Long id, Long empresaId);

    Optional<Agendamento> findByNumeroAgendamento(String numeroAgendamento);

    List<Agendamento> findByClienteId(Long clienteId);

    List<Agendamento> findByVeiculoId(Long veiculoId);

    List<Agendamento> findByStatus(StatusAgendamento status);

    List<Agendamento> findByDataAgendamento(LocalDate dataAgendamento);

    List<Agendamento> findByMecanicoAlocadoId(Long mecanicoId);

    @Query("SELECT a FROM Agendamento a WHERE a.empresaId = :empresaId AND a.dataAgendamento BETWEEN :dataInicio AND :dataFim")
    List<Agendamento> findByEmpresaAndPeriodo(@Param("empresaId") Long empresaId,
            @Param("dataInicio") LocalDate dataInicio,
            @Param("dataFim") LocalDate dataFim);

    @Query("SELECT a FROM Agendamento a WHERE a.status = :status AND a.dataAgendamento = :data")
    List<Agendamento> findByStatusAndData(@Param("status") StatusAgendamento status,
            @Param("data") LocalDate data);

    @Query("SELECT a FROM Agendamento a WHERE a.empresaId = :empresaId AND a.confirmadoCliente = false AND a.dataAgendamento >= :dataAtual")
    List<Agendamento> findAgendamentosNaoConfirmados(@Param("empresaId") Long empresaId,
            @Param("dataAtual") LocalDate dataAtual);

    @Query("SELECT a FROM Agendamento a WHERE a.empresaId = :empresaId AND a.veiculoId = :veiculoId " +
           "AND a.dataAgendamento = :dataAgendamento " +
           "AND a.status NOT IN (com.neritech.saas.agendamento.domain.enums.StatusAgendamento.CANCELADO, " +
           "com.neritech.saas.agendamento.domain.enums.StatusAgendamento.REAGENDADO, " +
           "com.neritech.saas.agendamento.domain.enums.StatusAgendamento.RECUSADO) " +
           "AND (:id IS NULL OR a.id <> :id) " +
           "AND a.horaInicio < :horaFim AND a.horaFim > :horaInicio")
    List<Agendamento> findConflictingAgendamentos(@Param("empresaId") Long empresaId,
                                                @Param("veiculoId") Long veiculoId,
                                                @Param("dataAgendamento") LocalDate dataAgendamento,
                                                @Param("horaInicio") java.time.LocalTime horaInicio,
                                                @Param("horaFim") java.time.LocalTime horaFim,
                                                @Param("id") Long id);
}

