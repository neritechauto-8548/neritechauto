package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.GrupoContasPagar;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface GrupoContasPagarRepository extends JpaRepository<GrupoContasPagar, Long> {
    Optional<GrupoContasPagar> findByIdAndEmpresaId(Long id, Long empresaId);
}
