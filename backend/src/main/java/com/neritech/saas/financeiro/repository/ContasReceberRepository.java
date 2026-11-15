package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.ContasReceber;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ContasReceberRepository
        extends JpaRepository<ContasReceber, Long>, JpaSpecificationExecutor<ContasReceber> {
    Page<ContasReceber> findByEmpresaId(Long empresaId, Pageable pageable);
    java.util.List<ContasReceber> findByEmpresaId(Long empresaId);
    java.util.List<ContasReceber> findByEmpresaIdAndDataVencimentoBetween(Long empresaId, java.time.LocalDate inicio, java.time.LocalDate fim);

    Optional<ContasReceber> findByIdAndEmpresaId(Long id, Long empresaId);
    java.util.List<ContasReceber> findByGrupo_IdAndEmpresaId(Long grupoId, Long empresaId);
    boolean existsByIdAndEmpresaId(Long id, Long empresaId);

    Optional<ContasReceber> findByEmpresaIdAndNumeroTitulo(Long empresaId, String numeroTitulo);

    @org.springframework.data.jpa.repository.Query("SELECT SUM(c.valorPago) FROM ContasReceber c WHERE c.empresaId = :empresaId AND c.dataVencimento BETWEEN :inicio AND :fim")
    java.math.BigDecimal calculateFaturamentoMes(@org.springframework.data.repository.query.Param("empresaId") Long empresaId, @org.springframework.data.repository.query.Param("inicio") java.time.LocalDate inicio, @org.springframework.data.repository.query.Param("fim") java.time.LocalDate fim);

    @org.springframework.data.jpa.repository.Query("SELECT SUM(c.valorPendente) FROM ContasReceber c WHERE c.empresaId = :empresaId AND c.status <> 'PAGO' AND c.status <> 'CANCELADO'")
    java.math.BigDecimal calculateTotalPendentes(@org.springframework.data.repository.query.Param("empresaId") Long empresaId);

    @org.springframework.data.jpa.repository.Query("SELECT SUM(c.valorPendente) FROM ContasReceber c WHERE c.empresaId = :empresaId AND c.dataVencimento < :hoje AND c.status <> 'PAGO' AND c.status <> 'CANCELADO'")
    java.math.BigDecimal calculateTotalVencidos(@org.springframework.data.repository.query.Param("empresaId") Long empresaId, @org.springframework.data.repository.query.Param("hoje") java.time.LocalDate hoje);

    @org.springframework.data.jpa.repository.Query("SELECT SUM(c.valorPendente) FROM ContasReceber c WHERE c.empresaId = :empresaId AND c.dataVencimento BETWEEN :inicio AND :fim AND c.status <> 'PAGO' AND c.status <> 'CANCELADO'")
    java.math.BigDecimal calculatePendentesPorVencimento(@org.springframework.data.repository.query.Param("empresaId") Long empresaId, @org.springframework.data.repository.query.Param("inicio") java.time.LocalDate inicio, @org.springframework.data.repository.query.Param("fim") java.time.LocalDate fim);

    @org.springframework.data.jpa.repository.Query("SELECT DISTINCT c FROM ContasReceber c LEFT JOIN FETCH c.recebimentos WHERE c.id IN :ids AND c.empresaId = :empresaId")
    java.util.List<ContasReceber> findAllByIdsAndEmpresaId(@org.springframework.data.repository.query.Param("ids") java.util.Collection<Long> ids, @org.springframework.data.repository.query.Param("empresaId") Long empresaId);
}

