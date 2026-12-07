package com.neritech.saas.agendamento.repository;

import com.neritech.saas.agendamento.domain.Reagendamento;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ReagendamentoRepository extends JpaRepository<Reagendamento, Long> {
    @Query("select r from Reagendamento r where r.id = :id and r.empresaId = :empresaId")
    Optional<Reagendamento> findByIdAndEmpresaId(@Param("id") Long id, @Param("empresaId") Long empresaId);

    @Query("select r from Reagendamento r where r.agendamentoOriginal.id = :agendamentoId "
            + "and r.empresaId = :empresaId order by r.dataReagendamento desc, r.id desc")
    List<Reagendamento> findByAgendamentoOriginalIdAndEmpresaId(
            @Param("agendamentoId") Long agendamentoId, @Param("empresaId") Long empresaId);

    @Query("select r from Reagendamento r where r.agendamentoNovo.id = :agendamentoId "
            + "and r.empresaId = :empresaId")
    List<Reagendamento> findByAgendamentoNovoIdAndEmpresaId(
            @Param("agendamentoId") Long agendamentoId, @Param("empresaId") Long empresaId);
}
