package com.neritech.saas.financeiro.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;

@Entity
@Table(name = "fin_previsoes_pagamento")
@Getter @Setter
public class PrevisaoPagamento extends TenantEntity {
    @Column(name="tipo_favorecido", nullable=false, length=20) private String tipoFavorecido;
    @Column(name="fornecedor_id") private Long fornecedorId;
    @Column(name="funcionario_id") private Long funcionarioId;
    @Column(name="descricao", nullable=false) private String descricao;
    @Column(name="numero_documento") private String numeroDocumento;
    @Column(name="plano_contas_id", nullable=false) private Long planoContasId;
    @Column(name="tipo_documento_id", nullable=false) private Long tipoDocumentoId;
    @Column(name="centro_custo_id") private Long centroCustoId;
    @Column(name="conta_bancaria_id") private Long contaBancariaId;
    @Column(name="dia_pagamento", nullable=false) private Integer diaPagamento;
    @Column(name="valor", nullable=false, precision=12, scale=2) private BigDecimal valor;
    @Column(name="ativo", nullable=false) private boolean ativo = true;
}
