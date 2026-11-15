package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record ConfiguracaoBoletoContaBancariaRequest(
        @Size(max = 40) String numeroConvenio,
        @Size(max = 120) String descricaoConvenio,
        @Size(max = 30) String carteira,
        @Size(max = 30) String variacaoCarteira,
        @Size(max = 30) String padraoCnab,
        @Size(max = 30) String reiniciarNumeroRemessa,
        @Size(max = 30) String numeroAtualRemessa,
        @Size(max = 30) String numeroControladoBanco,
        @Size(max = 30) String numeracaoAtualBoleto,
        Boolean convenioConsultaWs,
        @Size(max = 40) String documentoEspecies,
        @Size(max = 40) String tituloAceite,
        @Size(max = 10) String registroInstantaneo,
        Boolean taxaBancariaAtiva,
        BigDecimal taxaBancaria,
        @Size(max = 40) String dataPagamentoLancamentos,
        @Size(max = 30) String codigoDesconto1,
        Integer diasDesconto1,
        BigDecimal percentualTaxaDesconto1,
        BigDecimal valorDesconto1,
        @Size(max = 30) String codigoDesconto2,
        Integer diasDesconto2,
        BigDecimal percentualTaxaDesconto2,
        @Size(max = 30) String codigoJuros,
        Integer diasJuros,
        BigDecimal valorJuros,
        @Size(max = 30) String codigoMulta,
        Integer diasMulta,
        BigDecimal percentualTaxaMulta,
        @Size(max = 30) String codigoProtesto,
        @Size(max = 30) String codigoBaixaDevolucao,
        Integer prazoProtesto,
        Integer diasBaixaAutomatica,
        java.util.List<@Size(max = 500) String> mensagens) {
}
