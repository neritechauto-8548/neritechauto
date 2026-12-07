package com.neritech.saas.ordemservico.repository;

import com.neritech.saas.ordemservico.domain.PropostaOrcamento;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface PropostaOrcamentoRepository extends JpaRepository<PropostaOrcamento, Long> {
    Optional<PropostaOrcamento> findByIdAndEmpresaId(Long id, Long empresaId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PropostaOrcamento p where p.id = :id and p.empresaId = :empresaId")
    Optional<PropostaOrcamento> buscarParaConversao(@Param("id") Long id, @Param("empresaId") Long empresaId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PropostaOrcamento p where p.id = :id and p.empresaId = :empresaId")
    Optional<PropostaOrcamento> buscarParaEdicao(@Param("id") Long id, @Param("empresaId") Long empresaId);
    Optional<PropostaOrcamento> findByTokenClienteHash(String tokenClienteHash);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PropostaOrcamento p where p.tokenClienteHash = :tokenHash")
    Optional<PropostaOrcamento> buscarParaResposta(@Param("tokenHash") String tokenHash);
    Page<PropostaOrcamento> findByEmpresaId(Long empresaId, Pageable pageable);
    @Query("select p from PropostaOrcamento p where p.empresaId = :empresaId and (:status = '' or (case when p.status = 'ENVIADO' and p.tokenExpiraEm is not null and p.tokenExpiraEm <= :agora then 'EXPIRADO' else p.status end) = :status) and (:termo = '' or lower(p.numeroProposta) like lower(concat('%', :termo, '%')) or lower(p.cliente.nomeCompleto) like lower(concat('%', :termo, '%')) or lower(p.veiculo.placa) like lower(concat('%', :termo, '%')))")
    Page<PropostaOrcamento> pesquisar(@Param("empresaId") Long empresaId, @Param("status") String status,
            @Param("agora") LocalDateTime agora, @Param("termo") String termo, Pageable pageable);
    boolean existsByEmpresaIdAndNumeroProposta(Long empresaId, String numeroProposta);
}
