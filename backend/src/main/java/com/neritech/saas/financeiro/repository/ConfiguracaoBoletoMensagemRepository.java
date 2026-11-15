package com.neritech.saas.financeiro.repository;

import com.neritech.saas.financeiro.domain.ConfiguracaoBoletoMensagem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ConfiguracaoBoletoMensagemRepository extends JpaRepository<ConfiguracaoBoletoMensagem, Long> {
    List<ConfiguracaoBoletoMensagem> findByConfiguracaoBoletoIdOrderBySequencia(Long configuracaoBoletoId);
    void deleteByConfiguracaoBoletoId(Long configuracaoBoletoId);
}
