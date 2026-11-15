package com.neritech.saas.estoque.repository;

import com.neritech.saas.estoque.domain.Estoque;
import com.neritech.saas.estoque.domain.enums.StatusEstoque;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import jakarta.persistence.LockModeType;

@Repository
public interface EstoqueRepository extends JpaRepository<Estoque, Long> {

    Page<Estoque> findByEmpresaId(Long empresaId, Pageable pageable);

    Page<Estoque> findByEmpresaIdAndStatus(Long empresaId, StatusEstoque status, Pageable pageable);

    Page<Estoque> findByEmpresaIdAndProdutoId(Long empresaId, Long produtoId, Pageable pageable);

    java.util.Optional<Estoque> findFirstByEmpresaIdAndProdutoId(Long empresaId, Long produtoId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Estoque e where e.empresaId = :empresaId and e.produto.id = :produtoId order by e.id")
    java.util.List<Estoque> bloquearPorEmpresaEProduto(@Param("empresaId") Long empresaId, @Param("produtoId") Long produtoId);

    void deleteByProdutoId(Long produtoId);
}

