package com.neritech.saas.informativos.repository;

import com.neritech.saas.informativos.domain.Informativo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InformativoRepository extends JpaRepository<Informativo, Long> {
    List<Informativo> findAllByEmpresaIdOrderByDataInformativoDescIdDesc(Long empresaId);
    Optional<Informativo> findByIdAndEmpresaId(Long id, Long empresaId);
}
