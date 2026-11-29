package com.neritech.saas.fiscal.repository;

import com.neritech.saas.comunicacao.domain.enums.Ambiente;
import com.neritech.saas.fiscal.domain.ConfiguracaoNfe;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public interface ConfiguracaoNfeRepository extends JpaRepository<ConfiguracaoNfe, Long> {
    Optional<ConfiguracaoNfe> findByEmpresaIdAndAmbiente(Long empresaId, Ambiente ambiente);
    Optional<ConfiguracaoNfe> findByIdAndEmpresaId(Long id, Long empresaId);
    List<ConfiguracaoNfe> findAllByEmpresaId(Long empresaId);
}
