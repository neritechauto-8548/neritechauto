package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.GrupoContasReceber;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface GrupoContasReceberRepository extends JpaRepository<GrupoContasReceber, Long> {
    Optional<GrupoContasReceber> findByIdAndEmpresaId(Long id, Long empresaId);
}
