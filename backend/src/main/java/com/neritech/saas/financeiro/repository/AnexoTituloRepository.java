package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.AnexoTitulo;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface AnexoTituloRepository extends JpaRepository<AnexoTitulo, Long> {
    Optional<AnexoTitulo> findByIdAndEmpresaIdAndContaReceber_Id(Long id, Long empresaId, Long contaReceberId);
}
