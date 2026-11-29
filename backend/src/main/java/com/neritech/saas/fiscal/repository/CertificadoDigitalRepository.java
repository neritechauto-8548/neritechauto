package com.neritech.saas.fiscal.repository;

import com.neritech.saas.fiscal.domain.CertificadoDigital;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public interface CertificadoDigitalRepository extends JpaRepository<CertificadoDigital, Long> {
    List<CertificadoDigital> findAllByEmpresaId(Long empresaId);
    Optional<CertificadoDigital> findByIdAndEmpresaId(Long id, Long empresaId);
}
