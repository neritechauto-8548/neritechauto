package com.neritech.saas.produtoServico.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "kits_produtos_servicos")
public class KitProdutoServico extends TenantEntity {
    @Column(name = "descricao", nullable = false, length = 255)
    private String descricao;
    @Column(name = "acrescimo_percentual", nullable = false, precision = 7, scale = 2)
    private BigDecimal acrescimoPercentual = BigDecimal.ZERO;
    @Column(name = "ativo", nullable = false)
    private Boolean ativo = true;
    @OneToMany(mappedBy = "kit", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    private List<ItemKitProdutoServico> itens = new ArrayList<>();
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
    public BigDecimal getAcrescimoPercentual() { return acrescimoPercentual; }
    public void setAcrescimoPercentual(BigDecimal acrescimoPercentual) { this.acrescimoPercentual = acrescimoPercentual; }
    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }
    public List<ItemKitProdutoServico> getItens() { return itens; }
    public void setItens(List<ItemKitProdutoServico> itens) { this.itens.clear(); for (ItemKitProdutoServico item : itens) adicionarItem(item); }
    public void adicionarItem(ItemKitProdutoServico item) { item.setKit(this); this.itens.add(item); }
}
