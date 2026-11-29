package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record BackofficeRelatoriosResumo(
        List<EmpresaSituacao> empresas,
        List<AssinaturaPlano> assinaturas,
        List<ReceitaMensal> receitaMensal,
        List<CatalogoTipo> catalogo,
        boolean telemetriaUtilizacaoDisponivel
) {
    public record EmpresaSituacao(String situacao, long quantidade) {}
    public record AssinaturaPlano(String plano, String situacao, long quantidade) {}
    public record ReceitaMensal(LocalDate competencia, String moeda, long pagamentos, BigDecimal recebido) {}
    public record CatalogoTipo(String tipoVeiculo, long marcas, long modelos, long versoes,
                               long anosModelo, long imagensAprovadas) {}
}
