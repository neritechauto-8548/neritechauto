package com.neritech.saas.empresa.repository;

import com.neritech.saas.empresa.domain.PlanoAssinatura;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface PlanoAssinaturaRepository
        extends JpaRepository<PlanoAssinatura, Long>, JpaSpecificationExecutor<PlanoAssinatura> {
    List<PlanoAssinatura> findByAtivoTrue();

    java.util.Optional<PlanoAssinatura> findByIdAndAtivoTrue(Long id);

    java.util.Optional<PlanoAssinatura> findByStripePrecoMensalIdOrStripePrecoAnualId(String mensal, String anual);
}
