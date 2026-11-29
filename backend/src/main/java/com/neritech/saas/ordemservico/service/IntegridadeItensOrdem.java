package com.neritech.saas.ordemservico.service;

import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.ordemservico.domain.OrdemServico;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
@RequiredArgsConstructor
class IntegridadeItensOrdem {
    private final OrdemServicoRepository ordens;
    private final JdbcTemplate jdbc;

    OrdemServico bloquearParaEdicao(Long ordemId) {
        if (ordemId == null) throw new IllegalArgumentException("Informe a ordem de serviço.");
        var ordem = ordens.lockByIdAndEmpresaId(ordemId, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Ordem de serviço não encontrada"));
        var status = ordem.getStatus();
        if (ordem.getTipoOS() == TipoOS.VENDA_PRODUTO || status != null
                && (Boolean.TRUE.equals(status.getFinalizaOS()) || Boolean.TRUE.equals(status.getCancelaOS()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Os itens da ordem não podem ser alterados neste estado.");
        }
        return ordem;
    }

    record Valores(BigDecimal bruto, BigDecimal desconto, BigDecimal liquido) {}

    Valores calcular(BigDecimal quantidade, BigDecimal unitario, BigDecimal percentual, BigDecimal valor) {
        BigDecimal qtd = quantidade == null ? BigDecimal.ONE : quantidade;
        BigDecimal bruto = qtd.multiply(unitario).setScale(2, RoundingMode.HALF_UP);
        BigDecimal desconto = zero(valor);
        if (percentual != null && percentual.signum() > 0) {
            BigDecimal calculado = bruto.multiply(percentual).movePointLeft(2).setScale(2, RoundingMode.HALF_UP);
            if (desconto.signum() > 0 && calculado.compareTo(desconto) != 0) {
                throw new IllegalArgumentException("O valor do desconto não corresponde ao percentual informado.");
            }
            desconto = calculado;
        }
        if (desconto.compareTo(bruto) > 0 || bruto.precision() > 10) {
            throw new IllegalArgumentException("Confira o desconto e o limite de valor do item.");
        }
        return new Valores(bruto, desconto, bruto.subtract(desconto));
    }

    void recalcular(OrdemServico ordem, boolean aposAlteracaoItem) {
        var totais = jdbc.queryForObject("""
                select count(*) quantidade,
                       coalesce(sum(valor_final) filter (where produto), 0) produtos,
                       coalesce(sum(valor_final) filter (where not produto), 0) servicos
                from (
                    select valor_final, true produto from itens_os_produtos where ordem_servico_id=?
                    union all
                    select valor_final, false produto from itens_os_servicos where ordem_servico_id=?
                ) itens
                """, (rs, i) -> new Totais(rs.getLong("quantidade"), rs.getBigDecimal("produtos"),
                rs.getBigDecimal("servicos")), ordem.getId(), ordem.getId());
        if (totais.quantidade() == 0 && !aposAlteracaoItem) return;
        var total = totais.produtos().add(totais.servicos())
                .subtract(zero(ordem.getValorDesconto())).add(zero(ordem.getValorAcrescimo())).setScale(2, RoundingMode.HALF_UP);
        if (total.signum() < 0 || total.precision() > 10 || zero(ordem.getValorEntrada()).compareTo(total) > 0) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Revise os descontos, o valor de entrada e o total da ordem de serviço.");
        }
        ordem.setValorProdutos(totais.produtos());
        ordem.setValorServicos(totais.servicos());
        ordem.setValorTotal(total);
    }

    private record Totais(long quantidade, BigDecimal produtos, BigDecimal servicos) {}

    private BigDecimal zero(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }
}
