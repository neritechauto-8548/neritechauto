package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.BoletoArquivo;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BoletoArquivoRepository extends JpaRepository<BoletoArquivo, Long> {
    List<BoletoArquivo> findTop100ByEmpresaIdAndTipoOrderByDataCadastroDesc(Long empresaId, String tipo);
}
