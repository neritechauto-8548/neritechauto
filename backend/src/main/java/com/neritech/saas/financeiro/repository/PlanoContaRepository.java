package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.PlanoConta;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public interface PlanoContaRepository extends JpaRepository<PlanoConta, Long>, JpaSpecificationExecutor<PlanoConta> {
    Page<PlanoConta> findByEmpresaId(Long empresaId, Pageable pageable);
    List<PlanoConta> findAllByEmpresaId(Long empresaId);
    List<PlanoConta> findByEmpresaIdAndAtivoTrueAndAceitaLancamentoTrueOrderByCodigoAsc(Long empresaId);

    Optional<PlanoConta> findById(Long id);
    Optional<PlanoConta> findByIdAndEmpresaId(Long id, Long empresaId);
    boolean existsByEmpresaIdAndCodigo(Long empresaId, String codigo);
    boolean existsByContaPai_IdAndEmpresaId(Long contaPaiId, Long empresaId);
}

