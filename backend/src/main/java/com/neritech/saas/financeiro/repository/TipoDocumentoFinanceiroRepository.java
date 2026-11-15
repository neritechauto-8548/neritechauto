package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.TipoDocumentoFinanceiro;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TipoDocumentoFinanceiroRepository extends JpaRepository<TipoDocumentoFinanceiro, Long> {
    List<TipoDocumentoFinanceiro> findByEmpresaIdOrderByDescricaoAsc(Long empresaId);
    Optional<TipoDocumentoFinanceiro> findByIdAndEmpresaId(Long id, Long empresaId);
    boolean existsByEmpresaIdAndSiglaIgnoreCase(Long empresaId, String sigla);
    boolean existsByEmpresaIdAndSiglaIgnoreCaseAndIdNot(Long empresaId, String sigla, Long id);
}
