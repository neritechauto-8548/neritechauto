package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.ConfiguracaoBoletoContaBancaria;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ConfiguracaoBoletoContaBancariaRepository extends JpaRepository<ConfiguracaoBoletoContaBancaria, Long> {
    Optional<ConfiguracaoBoletoContaBancaria> findByContaBancariaIdAndEmpresaId(Long contaBancariaId, Long empresaId);
}
