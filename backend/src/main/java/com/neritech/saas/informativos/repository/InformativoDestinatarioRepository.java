package com.neritech.saas.informativos.repository;

import com.neritech.saas.informativos.domain.InformativoDestinatario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InformativoDestinatarioRepository extends JpaRepository<InformativoDestinatario, Long> {
    List<InformativoDestinatario> findAllByInformativoIdAndEmpresaId(Long informativoId, Long empresaId);
    void deleteAllByInformativoIdAndEmpresaId(Long informativoId, Long empresaId);
}
