package com.neritech.saas.financeiro.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;

@Entity
@Table(name = "configuracoes_boleto_contas_bancarias")
@Getter
@Setter
public class ConfiguracaoBoletoContaBancaria extends TenantEntity {
    @Column(name = "conta_bancaria_id", nullable = false, unique = true)
    private Long contaBancariaId;

    @Column(name = "numero_convenio", length = 40)
    private String numeroConvenio;

    @Column(name = "descricao_convenio", length = 120)
    private String descricaoConvenio;

    @Column(name = "carteira", length = 30)
    private String carteira;

    @Column(name = "variacao_carteira", length = 30)
    private String variacaoCarteira;

    @Column(name = "padrao_cnab", length = 30)
    private String padraoCnab;

    @Column(name = "reiniciar_numero_remessa", length = 30)
    private String reiniciarNumeroRemessa;

    @Column(name = "numero_atual_remessa", length = 30)
    private String numeroAtualRemessa;

    @Column(name = "numero_controlado_banco", length = 30)
    private String numeroControladoBanco;

    @Column(name = "numeracao_atual_boleto", length = 30)
    private String numeracaoAtualBoleto;

    @Column(name = "convenio_consulta_ws", nullable = false)
    private Boolean convenioConsultaWs = true;

    @Column(name = "documento_especies", length = 40)
    private String documentoEspecies;

    @Column(name = "titulo_aceite", length = 40)
    private String tituloAceite;

    @Column(name = "registro_instantaneo", length = 10)
    private String registroInstantaneo;

    @Column(name = "taxa_bancaria_ativa", nullable = false)
    private Boolean taxaBancariaAtiva = false;

    @Column(name = "taxa_bancaria", precision = 12, scale = 2)
    private BigDecimal taxaBancaria;

    @Column(name = "data_pagamento_lancamentos", length = 40)
    private String dataPagamentoLancamentos;

    @Column(name = "codigo_desconto_1", length = 30)
    private String codigoDesconto1;

    @Column(name = "dias_desconto_1")
    private Integer diasDesconto1;

    @Column(name = "percentual_taxa_desconto_1", precision = 8, scale = 4)
    private BigDecimal percentualTaxaDesconto1;

    @Column(name = "valor_desconto_1", precision = 12, scale = 2)
    private BigDecimal valorDesconto1;

    @Column(name = "codigo_desconto_2", length = 30)
    private String codigoDesconto2;

    @Column(name = "dias_desconto_2")
    private Integer diasDesconto2;

    @Column(name = "percentual_taxa_desconto_2", precision = 8, scale = 4)
    private BigDecimal percentualTaxaDesconto2;

    @Column(name = "codigo_juros", length = 30)
    private String codigoJuros;

    @Column(name = "dias_juros")
    private Integer diasJuros;

    @Column(name = "valor_juros", precision = 12, scale = 2)
    private BigDecimal valorJuros;

    @Column(name = "codigo_multa", length = 30)
    private String codigoMulta;

    @Column(name = "dias_multa")
    private Integer diasMulta;

    @Column(name = "percentual_taxa_multa", precision = 8, scale = 4)
    private BigDecimal percentualTaxaMulta;

    @Column(name = "codigo_protesto", length = 30)
    private String codigoProtesto;

    @Column(name = "codigo_baixa_devolucao", length = 30)
    private String codigoBaixaDevolucao;

    @Column(name = "prazo_protesto")
    private Integer prazoProtesto;

    @Column(name = "dias_baixa_automatica")
    private Integer diasBaixaAutomatica;
}
