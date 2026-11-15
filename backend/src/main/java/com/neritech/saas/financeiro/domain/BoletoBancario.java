package com.neritech.saas.financeiro.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_boletos_bancarios", uniqueConstraints = {
        @UniqueConstraint(name = "uk_fin_boletos_empresa_nosso_numero", columnNames = {"empresa_id", "nosso_numero"})
})
@Getter
@Setter
public class BoletoBancario extends TenantEntity {
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "conta_receber_id", nullable = false, unique = true)
    private ContasReceber contaReceber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "conta_bancaria_id", nullable = false)
    private ContaBancaria contaBancaria;

    @Column(name = "codigo_parcela", length = 60)
    private String codigoParcela;

    @Column(name = "nosso_numero", nullable = false, length = 40)
    private String nossoNumero;

    @Column(name = "numero_documento", length = 80)
    private String numeroDocumento;

    @Column(name = "data_emissao", nullable = false)
    private LocalDate dataEmissao;

    @Column(name = "data_vencimento", nullable = false)
    private LocalDate dataVencimento;

    @Column(name = "valor", nullable = false, precision = 12, scale = 2)
    private BigDecimal valor;

    @Column(name = "situacao", nullable = false, length = 30)
    private String situacao = "EMITIDO";

    @Column(name = "remessa_gerada", nullable = false)
    private Boolean remessaGerada = false;

    @Column(name = "data_remessa")
    private LocalDateTime dataRemessa;

    @Column(name = "data_retorno")
    private LocalDateTime dataRetorno;

    @Column(name = "data_solicitacao_baixa")
    private LocalDateTime dataSolicitacaoBaixa;

    @Column(name = "ultima_ocorrencia", length = 500)
    private String ultimaOcorrencia;
}
