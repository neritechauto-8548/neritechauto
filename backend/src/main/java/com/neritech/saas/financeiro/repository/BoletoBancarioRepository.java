package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.BoletoBancario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import java.util.Optional;

public interface BoletoBancarioRepository extends JpaRepository<BoletoBancario, Long>, JpaSpecificationExecutor<BoletoBancario> {
    Optional<BoletoBancario> findByIdAndEmpresaId(Long id, Long empresaId);
    Optional<BoletoBancario> findByContaReceber_IdAndEmpresaId(Long contaReceberId, Long empresaId);
    boolean existsByContaReceber_IdAndEmpresaId(Long contaReceberId, Long empresaId);
    Optional<BoletoBancario> findByNossoNumeroAndEmpresaId(String nossoNumero, Long empresaId);
}
