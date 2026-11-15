package com.neritech.saas.financeiro.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;

@Entity
@Table(name = "fin_tipo_documento_parcelas")
@Getter
@Setter
public class TipoDocumentoParcela {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tipo_documento_id", nullable = false)
    private TipoDocumentoFinanceiro tipoDocumento;
    @Column(name = "numero_parcelas", nullable = false)
    private Integer numeroParcelas;
    @Column(name = "percentual", nullable = false, precision = 7, scale = 4)
    private BigDecimal percentual;
}
