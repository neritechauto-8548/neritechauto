package com.neritech.saas.produtoServico.domain;

import com.neritech.saas.common.audit.BaseEntity;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "itens_kits_produtos_servicos")
public class ItemKitProdutoServico extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "kit_id", nullable = false)
    private KitProdutoServico kit;
    @Column(name = "tipo_item", nullable = false, length = 10)
    private String tipoItem;
    @Column(name = "produto_id")
    private Long produtoId;
    @Column(name = "servico_id")
    private Long servicoId;
    @Column(name = "quantidade", nullable = false, precision = 12, scale = 3)
    private BigDecimal quantidade = BigDecimal.ONE;
    @Column(name = "acrescimo_percentual", nullable = false, precision = 7, scale = 2)
    private BigDecimal acrescimoPercentual = BigDecimal.ZERO;
    public KitProdutoServico getKit() { return kit; }
    public void setKit(KitProdutoServico kit) { this.kit = kit; }
    public String getTipoItem() { return tipoItem; }
    public void setTipoItem(String tipoItem) { this.tipoItem = tipoItem; }
    public Long getProdutoId() { return produtoId; }
    public void setProdutoId(Long produtoId) { this.produtoId = produtoId; }
    public Long getServicoId() { return servicoId; }
    public void setServicoId(Long servicoId) { this.servicoId = servicoId; }
    public BigDecimal getQuantidade() { return quantidade; }
    public void setQuantidade(BigDecimal quantidade) { this.quantidade = quantidade; }
    public BigDecimal getAcrescimoPercentual() { return acrescimoPercentual; }
    public void setAcrescimoPercentual(BigDecimal acrescimoPercentual) { this.acrescimoPercentual = acrescimoPercentual; }
}
