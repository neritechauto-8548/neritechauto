package com.neritech.saas.estoque.repository;

import com.neritech.saas.estoque.domain.Inventario;
import com.neritech.saas.estoque.domain.enums.StatusInventario;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;
import jakarta.persistence.LockModeType;

@Repository
public interface InventarioRepository extends JpaRepository<Inventario, Long> {

    Page<Inventario> findByEmpresaId(Long empresaId, Pageable pageable);

    @Query("""
            select i from Inventario i
            where i.empresaId = :empresaId
              and (lower(i.codigo) like concat('%', lower(:busca), '%')
                   or lower(i.descricao) like concat('%', lower(:busca), '%')
                   or cast(i.id as string) like concat('%', :busca, '%'))
            """)
    Page<Inventario> pesquisarPorEmpresa(@Param("empresaId") Long empresaId, @Param("busca") String busca,
            Pageable pageable);

    java.util.Optional<Inventario> findByIdAndEmpresaId(Long id, Long empresaId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Inventario i where i.id = :id and i.empresaId = :empresaId")
    Optional<Inventario> findByIdAndEmpresaIdForUpdate(@Param("id") Long id, @Param("empresaId") Long empresaId);

    Page<Inventario> findByEmpresaIdAndStatus(Long empresaId, StatusInventario status, Pageable pageable);

    Optional<Inventario> findByEmpresaIdAndCodigo(Long empresaId, String codigo);

    boolean existsByEmpresaIdAndCodigo(Long empresaId, String codigo);
}

