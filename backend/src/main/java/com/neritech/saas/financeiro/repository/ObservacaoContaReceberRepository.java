package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.ObservacaoContaReceber;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ObservacaoContaReceberRepository extends JpaRepository<ObservacaoContaReceber, Long> {
    List<ObservacaoContaReceber> findByEmpresaIdAndConta_IdOrderByDataCadastroAsc(Long empresaId, Long contaId);
}
