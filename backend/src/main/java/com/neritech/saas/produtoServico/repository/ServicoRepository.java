package com.neritech.saas.produtoServico.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.neritech.saas.produtoServico.domain.Servico;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface ServicoRepository extends JpaRepository<Servico, Long> {

    List<Servico> findByEmpresaId(Long empresaId);

    boolean existsByNomeAndEmpresaId(String nome, Long empresaId);

    boolean existsByEmpresaIdAndNomeIgnoreCase(Long empresaId, String nome);

    boolean existsByEmpresaIdAndNomeIgnoreCaseAndIdNot(Long empresaId, String nome, Long id);
    boolean existsByEmpresaIdAndCodigoIgnoreCase(Long empresaId, String codigo);
    boolean existsByEmpresaIdAndCodigoIgnoreCaseAndIdNot(Long empresaId, String codigo, Long id);
    java.util.Optional<Servico> findByIdAndEmpresaId(Long id, Long empresaId);

    Page<Servico> findByEmpresaId(Long empresaId, Pageable pageable);

    Page<Servico> findByEmpresaIdAndNomeContainingIgnoreCase(Long empresaId, String nome, Pageable pageable);

    Page<Servico> findByEmpresaIdAndAtivoTrue(Long empresaId, Pageable pageable);

    Page<Servico> findByEmpresaIdAndAtivoFalse(Long empresaId, Pageable pageable);

    @Query(value = """
            select a.tempo from veiculos v
            join aplicacoes_servico_modelo a on a.empresa_id=v.empresa_id
                and a.modelo_id=v.modelo_id and a.marca_id=v.marca_id
            where v.id=:veiculoId and v.empresa_id=:empresaId and a.servico_id=:servicoId
            """, nativeQuery = true)
    Optional<BigDecimal> buscarTempoPorVeiculo(@Param("empresaId") Long empresaId,
            @Param("servicoId") Long servicoId, @Param("veiculoId") Long veiculoId);

    @Query("SELECT s FROM Servico s WHERE s.empresaId = :empresaId AND " +
            "(:ativo IS NULL OR s.ativo = :ativo) AND (:areaId IS NULL OR s.areaId = :areaId) AND " +
            "(:search IS NULL OR LOWER(s.nome) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(COALESCE(s.codigo,'')) LIKE LOWER(CONCAT('%', :search, '%')))")
    Page<Servico> search(@Param("empresaId") Long empresaId, @Param("search") String search,
                         @Param("areaId") Long areaId, @Param("ativo") Boolean ativo, Pageable pageable);
}
