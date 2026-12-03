package com.neritech.saas.produtoServico.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;
import org.springframework.data.repository.query.Param;

import com.neritech.saas.produtoServico.domain.Produto;

@Repository
public interface ProdutoRepository extends JpaRepository<Produto, Long> {
    Page<Produto> findByEmpresaId(Long empresaId, Pageable pageable);
    Page<Produto> findByEmpresaIdAndTipoProduto(Long empresaId, String tipoProduto, Pageable pageable);

    java.util.Optional<Produto> findByIdAndEmpresaId(Long id, Long empresaId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select p from Produto p where p.id = :id and p.empresaId = :empresaId")
    java.util.Optional<Produto> bloquearPorIdAndEmpresaId(
            @org.springframework.data.repository.query.Param("id") Long id,
            @org.springframework.data.repository.query.Param("empresaId") Long empresaId);

    boolean existsByEmpresaIdAndCodigoInterno(Long empresaId, String codigoInterno);
    boolean existsByEmpresaIdAndCodigoBarras(Long empresaId, String codigoBarras);

    Page<Produto> findByEmpresaIdAndAtivoTrue(Long empresaId, Pageable pageable);

    Page<Produto> findByEmpresaIdAndCategoriaId(Long empresaId, Long categoriaId, Pageable pageable);

    @org.springframework.data.jpa.repository.Query("""
            SELECT p FROM Produto p LEFT JOIN p.categoria c
            WHERE p.empresaId = :empresaId AND p.tipoProduto = :tipoProduto
              AND (LOWER(COALESCE(p.nome, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.codigoInterno, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.codigoBarras, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.codigoFabricante, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.marca, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(c.nome, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.enderecoEstoque, '')) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<Produto> search(Long empresaId, String search, String tipoProduto, Pageable pageable);

    @org.springframework.data.jpa.repository.Query("""
            SELECT p FROM Produto p LEFT JOIN p.categoria c
            WHERE p.empresaId = :empresaId AND p.ativo = true AND p.tipoProduto = :tipoProduto
              AND (LOWER(COALESCE(p.nome, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.codigoInterno, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.codigoBarras, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.codigoFabricante, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.marca, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(c.nome, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(COALESCE(p.enderecoEstoque, '')) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<Produto> buscarAtivosParaAjuste(Long empresaId, String search, String tipoProduto, Pageable pageable);

    @org.springframework.data.jpa.repository.Query("""
            SELECT p FROM Produto p LEFT JOIN p.categoria c
            WHERE p.empresaId = :empresaId AND p.tipoProduto = :tipoProduto
              AND (:busca IS NULL OR LOWER(COALESCE(p.nome, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                   OR LOWER(COALESCE(p.codigoInterno, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                   OR LOWER(COALESCE(p.codigoBarras, '')) LIKE LOWER(CONCAT('%', :busca, '%'))
                   OR LOWER(COALESCE(p.codigoFabricante, '')) LIKE LOWER(CONCAT('%', :busca, '%')))
              AND (:descricao IS NULL OR LOWER(COALESCE(p.nome, '')) LIKE LOWER(CONCAT('%', :descricao, '%')))
              AND (:observacoes IS NULL OR LOWER(COALESCE(p.observacoes, '')) LIKE LOWER(CONCAT('%', :observacoes, '%')))
              AND (:codigoBarras IS NULL OR LOWER(COALESCE(p.codigoBarras, '')) LIKE LOWER(CONCAT('%', :codigoBarras, '%')))
              AND (:codigoInterno IS NULL OR LOWER(COALESCE(p.codigoInterno, '')) LIKE LOWER(CONCAT('%', :codigoInterno, '%')))
              AND (:codigoFabricante IS NULL OR LOWER(COALESCE(p.codigoFabricante, '')) LIKE LOWER(CONCAT('%', :codigoFabricante, '%')))
              AND (:codigoEmpresa IS NULL OR LOWER(COALESCE(p.codigoEmpresa, '')) LIKE LOWER(CONCAT('%', :codigoEmpresa, '%')))
              AND (:fabricante IS NULL OR LOWER(COALESCE(p.marca, '')) LIKE LOWER(CONCAT('%', :fabricante, '%')))
              AND (:grupo IS NULL OR LOWER(COALESCE(c.nome, '')) LIKE LOWER(CONCAT('%', :grupo, '%')))
              AND (:localizacao IS NULL OR LOWER(COALESCE(p.enderecoEstoque, '')) LIKE LOWER(CONCAT('%', :localizacao, '%')))
              AND (:ativo IS NULL OR p.ativo = :ativo)
              AND (:comEstoque = false OR p.quantidadeEstoque > 0)
              AND (:somenteSubstitutas = false OR p.codigoSubstituto1 IS NOT NULL OR p.codigoSubstituto2 IS NOT NULL)
            """)
    Page<Produto> filtrar(@Param("empresaId") Long empresaId,
            @Param("busca") String busca,
            @Param("descricao") String descricao,
            @Param("observacoes") String observacoes,
            @Param("codigoBarras") String codigoBarras,
            @Param("codigoInterno") String codigoInterno,
            @Param("codigoFabricante") String codigoFabricante,
            @Param("codigoEmpresa") String codigoEmpresa,
            @Param("fabricante") String fabricante,
            @Param("grupo") String grupo,
            @Param("localizacao") String localizacao,
            @Param("ativo") Boolean ativo,
            @Param("comEstoque") Boolean comEstoque,
            @Param("somenteSubstitutas") Boolean somenteSubstitutas,
            @Param("tipoProduto") String tipoProduto,
            Pageable pageable);
}

