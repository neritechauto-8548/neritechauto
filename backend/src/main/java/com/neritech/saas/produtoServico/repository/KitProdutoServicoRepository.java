package com.neritech.saas.produtoServico.repository;

import com.neritech.saas.produtoServico.domain.KitProdutoServico;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface KitProdutoServicoRepository extends JpaRepository<KitProdutoServico, Long> {
    @Query("SELECT k FROM KitProdutoServico k WHERE k.empresaId = :empresaId AND (:busca = '' OR LOWER(k.descricao) LIKE LOWER(CONCAT('%', :busca, '%'))) ORDER BY LOWER(k.descricao)")
    Page<KitProdutoServico> listar(@Param("empresaId") Long empresaId, @Param("busca") String busca, Pageable pageable);
    Optional<KitProdutoServico> findByIdAndEmpresaId(Long id, Long empresaId);
}
