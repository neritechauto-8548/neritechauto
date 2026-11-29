package com.neritech.saas.empresa.repository;

import com.neritech.saas.empresa.domain.AssinaturaEmpresa;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;
import java.util.Collection;

@Repository
public interface AssinaturaEmpresaRepository
        extends JpaRepository<AssinaturaEmpresa, Long>, JpaSpecificationExecutor<AssinaturaEmpresa> {
    List<AssinaturaEmpresa> findByEmpresaId(Long empresaId);

    Optional<AssinaturaEmpresa> findByEmpresaIdAndStatus(Long empresaId, StatusAssinatura status);

    Optional<AssinaturaEmpresa> findByStripeSubscriptionId(String stripeSubscriptionId);

    Optional<AssinaturaEmpresa> findByStripeCheckoutSessionId(String stripeCheckoutSessionId);

    @Query("select a.empresa.id from AssinaturaEmpresa a where a.stripeSubscriptionId = :id")
    Optional<Long> findEmpresaIdByStripeSubscriptionId(@Param("id") String id);

    @Query("select a.empresa.id from AssinaturaEmpresa a where a.stripeCheckoutSessionId = :id")
    Optional<Long> findEmpresaIdByStripeCheckoutSessionId(@Param("id") String id);

    Optional<AssinaturaEmpresa> findFirstByEmpresaIdAndStatusInOrderByDataInicioDesc(
            Long empresaId, Collection<StatusAssinatura> status);

    Optional<AssinaturaEmpresa> findFirstByEmpresaIdAndStripeCheckoutSessionIdIsNotNullAndStripeSubscriptionIdIsNullOrderByDataInicioDesc(
            Long empresaId);

    Optional<AssinaturaEmpresa> findFirstByEmpresaIdAndStatusAndStripeSubscriptionIdIsNullOrderByDataInicioDesc(
            Long empresaId, StatusAssinatura status);
    
    Optional<AssinaturaEmpresa> findFirstByEmpresaIdOrderByDataFimDesc(Long empresaId);
}

