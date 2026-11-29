package com.neritech.saas.empresa.repository;

import com.neritech.saas.empresa.domain.Empresa;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface EmpresaRepository extends JpaRepository<Empresa, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Empresa e where e.id = :id")
    Optional<Empresa> bloquearCadastro(@Param("id") Long id);

    @Query(value = """
            SELECT e.* FROM empresa e WHERE upper(regexp_replace(e.cnpj, '[^a-zA-Z0-9]', '', 'g')) = :documento
            ORDER BY e.id LIMIT 1
            """, nativeQuery = true)
    Optional<Empresa> buscarPorDocumento(@Param("documento") String documento);

    @Query(value = """
            SELECT EXISTS (SELECT 1 FROM empresa e
                WHERE upper(regexp_replace(e.cnpj, '[^a-zA-Z0-9]', '', 'g')) = :documento
                  AND e.id <> :empresaAtual)
            """, nativeQuery = true)
    boolean existeOutroCadastroComDocumento(@Param("documento") String documento, @Param("empresaAtual") long empresaAtual);

    Page<Empresa> findByRazaoSocialContainingIgnoreCase(String razaoSocial, Pageable pageable);

    Optional<Empresa> findByStripeCustomerId(String stripeCustomerId);
}
