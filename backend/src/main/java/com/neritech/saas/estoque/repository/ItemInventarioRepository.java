package com.neritech.saas.estoque.repository;

import com.neritech.saas.estoque.domain.ItemInventario;
import com.neritech.saas.estoque.domain.enums.StatusItemInventario;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.Optional;
import java.util.List;

@Repository
public interface ItemInventarioRepository extends JpaRepository<ItemInventario, Long> {

    Optional<ItemInventario> findByIdAndInventarioEmpresaId(Long id, Long empresaId);

    Page<ItemInventario> findByInventarioIdAndInventarioEmpresaId(Long inventarioId, Long empresaId, Pageable pageable);

    Page<ItemInventario> findByInventarioIdAndInventarioEmpresaIdAndStatus(Long inventarioId, Long empresaId,
            StatusItemInventario status, Pageable pageable);

    void deleteByProdutoId(Long produtoId);

    @Query(value = """
            select count(*),
                   count(quantidade_contada),
                   count(*) filter (where diferenca is not null and diferenca <> 0),
                   coalesce(sum(valor_total_sistema), 0.00),
                   coalesce(sum(valor_total_contado), 0.00),
                   coalesce(sum(diferenca_valor), 0.00)
            from itens_inventario
            where inventario_id = :inventarioId
            """, nativeQuery = true)
    List<Object[]> resumirPorInventario(@Param("inventarioId") Long inventarioId);
}
