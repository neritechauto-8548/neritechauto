package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.ContaBancariaContato;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ContaBancariaContatoRepository extends JpaRepository<ContaBancariaContato, Long> {
    List<ContaBancariaContato> findByContaBancariaIdAndEmpresaIdOrderByNome(Long contaBancariaId, Long empresaId);
    Optional<ContaBancariaContato> findByIdAndContaBancariaIdAndEmpresaId(Long id, Long contaBancariaId, Long empresaId);
}
