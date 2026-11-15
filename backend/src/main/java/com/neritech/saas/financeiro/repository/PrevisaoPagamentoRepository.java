package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.PrevisaoPagamento;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PrevisaoPagamentoRepository extends JpaRepository<PrevisaoPagamento, Long> {
    List<PrevisaoPagamento> findByEmpresaIdOrderByDescricaoAsc(Long empresaId);
    java.util.Optional<PrevisaoPagamento> findByIdAndEmpresaId(Long id, Long empresaId);
}
