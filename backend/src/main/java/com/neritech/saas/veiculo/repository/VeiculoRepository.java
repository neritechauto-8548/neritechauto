package com.neritech.saas.veiculo.repository;

import com.neritech.saas.veiculo.domain.Veiculo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VeiculoRepository extends JpaRepository<Veiculo, Long>, JpaSpecificationExecutor<Veiculo> {
    Optional<Veiculo> findByEmpresaIdAndPlaca(Long empresaId, String placa);
    Optional<Veiculo> findByEmpresaIdAndPlacaIgnoreCase(Long empresaId, String placa);
    Optional<Veiculo> findByIdAndEmpresaId(Long id, Long empresaId);

    List<Veiculo> findByEmpresaId(Long empresaId);

    List<Veiculo> findByClienteId(Long clienteId);
    List<Veiculo> findByClienteIdAndEmpresaId(Long clienteId, Long empresaId);

    @org.springframework.data.jpa.repository.Query("select case when count(v) > 0 then true else false end from Veiculo v where v.cliente.id = :clienteId and v.empresaId = ?#{T(com.neritech.saas.common.tenancy.TenantContext).getCurrentTenant()}")
    boolean existePorClienteNoEscopo(@org.springframework.data.repository.query.Param("clienteId") Long clienteId);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true, flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query("delete from Veiculo v where v.cliente.id = :clienteId and v.empresaId = ?#{T(com.neritech.saas.common.tenancy.TenantContext).getCurrentTenant()}")
    int deleteByClienteIdScoped(@org.springframework.data.repository.query.Param("clienteId") Long clienteId);
}

