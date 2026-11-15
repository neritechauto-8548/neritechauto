package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.TipoDocumentoParcela;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TipoDocumentoParcelaRepository extends JpaRepository<TipoDocumentoParcela, Long> {
    List<TipoDocumentoParcela> findByTipoDocumento_IdOrderByNumeroParcelasAsc(Long tipoDocumentoId);
    void deleteByIdAndTipoDocumento_Id(Long id, Long tipoDocumentoId);
}
