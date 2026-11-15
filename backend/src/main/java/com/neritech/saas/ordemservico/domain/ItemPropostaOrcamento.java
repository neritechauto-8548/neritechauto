package com.neritech.saas.ordemservico.domain;

import com.neritech.saas.common.audit.BaseEntity;
import com.neritech.saas.produtoServico.domain.Produto;
import com.neritech.saas.produtoServico.domain.Servico;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "itens_proposta_orcamento")
@Getter @Setter @NoArgsConstructor
public class ItemPropostaOrcamento extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "proposta_id", nullable = false)
    private PropostaOrcamento proposta;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "item_pai_id")
    private ItemPropostaOrcamento itemPai;
    @Column(name = "tipo_item", nullable = false, length = 16)
    private String tipoItem;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "servico_id")
    private Servico servico;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "produto_id")
    private Produto produto;
    @Column(name = "descricao", nullable = false, length = 500)
    private String descricao;
    @Column(name = "quantidade", nullable = false, precision = 10, scale = 2)
    private BigDecimal quantidade = BigDecimal.ONE;
    @Column(name = "valor_unitario", nullable = false, precision = 12, scale = 4)
    private BigDecimal valorUnitario = BigDecimal.ZERO;
    @Column(name = "desconto_percentual", nullable = false, precision = 5, scale = 2)
    private BigDecimal descontoPercentual = BigDecimal.ZERO;
    @Column(name = "desconto_valor", nullable = false, precision = 12, scale = 2)
    private BigDecimal descontoValor = BigDecimal.ZERO;
    @Column(name = "valor_final", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorFinal = BigDecimal.ZERO;
    @Column(name = "tempo_previsto_minutos")
    private Integer tempoPrevistoMinutos;
    @Column(name = "temporario", nullable = false)
    private boolean temporario;
    @Column(name = "resposta_cliente", nullable = false, length = 16)
    private String respostaCliente = "PENDENTE";
    @Column(name = "motivo_rejeicao", columnDefinition = "TEXT")
    private String motivoRejeicao;
    @Column(name = "ordem", nullable = false)
    private int ordem;
}
