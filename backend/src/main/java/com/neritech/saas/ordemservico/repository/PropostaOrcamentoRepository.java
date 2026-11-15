package com.neritech.saas.ordemservico.repository;

import com.neritech.saas.ordemservico.domain.PropostaOrcamento;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PropostaOrcamentoRepository extends JpaRepository<PropostaOrcamento, Long> {
    Optional<PropostaOrcamento> findByIdAndEmpresaId(Long id, Long empresaId);
    Optional<PropostaOrcamento> findByTokenClienteHash(String tokenClienteHash);
    Page<PropostaOrcamento> findByEmpresaId(Long empresaId, Pageable pageable);
    @Query("select p from PropostaOrcamento p where p.empresaId = :empresaId and (:status = '' or p.status = :status) and (:termo = '' or lower(p.numeroProposta) like lower(concat('%', :termo, '%')) or lower(p.cliente.nomeCompleto) like lower(concat('%', :termo, '%')) or lower(p.veiculo.placa) like lower(concat('%', :termo, '%')))")
    Page<PropostaOrcamento> pesquisar(@Param("empresaId") Long empresaId, @Param("status") String status, @Param("termo") String termo, Pageable pageable);
    boolean existsByEmpresaIdAndNumeroProposta(Long empresaId, String numeroProposta);
}
