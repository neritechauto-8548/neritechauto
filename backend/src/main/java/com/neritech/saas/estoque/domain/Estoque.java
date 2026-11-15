package com.neritech.saas.estoque.domain;

import com.neritech.saas.common.audit.BaseEntity;
import com.neritech.saas.estoque.domain.enums.StatusEstoque;
import com.neritech.saas.produtoServico.domain.Fornecedor;
import com.neritech.saas.produtoServico.domain.Produto;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "estoques")
public class Estoque extends BaseEntity {

    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "produto_id", nullable = false)
    private Produto produto;

    @Column(name = "quantidade_atual", precision = 10, scale = 2)
    private BigDecimal quantidadeAtual;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "fornecedor_id")
    private Fornecedor fornecedor;

    @Column(name = "preco_custo_lote", precision = 10, scale = 4)
    private BigDecimal precoCustoLote;

    @Column(name = "estoque_minimo", precision = 10, scale = 2) private BigDecimal estoqueMinimo;
    @Column(name = "estoque_maximo", precision = 10, scale = 2) private BigDecimal estoqueMaximo;
    @Column(name = "ipi_percentual", precision = 7, scale = 4) private BigDecimal ipiPercentual;
    @Column(name = "substituicao_tributaria", precision = 12, scale = 4) private BigDecimal substituicaoTributaria;
    @Column(name = "custo_fixo_percentual", precision = 7, scale = 4) private BigDecimal custoFixoPercentual;
    @Column(name = "valor_frete", precision = 12, scale = 4) private BigDecimal valorFrete;
    @Column(name = "despesas_operacionais_percentual", precision = 7, scale = 4) private BigDecimal despesasOperacionaisPercentual;
    @Column(name = "outras_despesas", precision = 12, scale = 4) private BigDecimal outrasDespesas;
    @Column(name = "custo_real", precision = 12, scale = 4) private BigDecimal custoReal;
    @Column(name = "localizacao", length = 150) private String localizacao;
    @Column(name = "icms_desonerado", precision = 12, scale = 4) private BigDecimal icmsDesonerado;
    @Column(name = "margem_lucro_percentual", precision = 7, scale = 4) private BigDecimal margemLucroPercentual;
    @Column(name = "desconto_maximo_percentual", precision = 7, scale = 4) private BigDecimal descontoMaximoPercentual;
    @Column(name = "preco_venda", precision = 12, scale = 4) private BigDecimal precoVenda;
    @Column(name = "comissao_percentual", precision = 7, scale = 4) private BigDecimal comissaoPercentual;

    @Column(name = "nota_fiscal_numero", length = 50)
    private String notaFiscalNumero;

    @Column(name = "certificado_qualidade_url", length = 500)
    private String certificadoQualidadeUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private StatusEstoque status = StatusEstoque.ATIVO;

    @Column(name = "motivo_bloqueio", columnDefinition = "TEXT")
    private String motivoBloqueio;

    @Column(name = "observacoes", columnDefinition = "TEXT")
    private String observacoes;

    @Column(name = "usuario_cadastro")
    private Long usuarioCadastro;

    // Getters and Setters
    public Long getEmpresaId() {
        return empresaId;
    }

    public void setEmpresaId(Long empresaId) {
        this.empresaId = empresaId;
    }

    public Produto getProduto() {
        return produto;
    }

    public void setProduto(Produto produto) {
        this.produto = produto;
    }

    public BigDecimal getQuantidadeAtual() {
        return quantidadeAtual;
    }

    public void setQuantidadeAtual(BigDecimal quantidadeAtual) {
        this.quantidadeAtual = quantidadeAtual;
    }

    public Fornecedor getFornecedor() {
        return fornecedor;
    }

    public void setFornecedor(Fornecedor fornecedor) {
        this.fornecedor = fornecedor;
    }

    public BigDecimal getPrecoCustoLote() {
        return precoCustoLote;
    }

    public void setPrecoCustoLote(BigDecimal precoCustoLote) {
        this.precoCustoLote = precoCustoLote;
    }

    public BigDecimal getEstoqueMinimo() { return estoqueMinimo; }
    public void setEstoqueMinimo(BigDecimal value) { this.estoqueMinimo = value; }
    public BigDecimal getEstoqueMaximo() { return estoqueMaximo; }
    public void setEstoqueMaximo(BigDecimal value) { this.estoqueMaximo = value; }
    public BigDecimal getIpiPercentual() { return ipiPercentual; }
    public void setIpiPercentual(BigDecimal value) { this.ipiPercentual = value; }
    public BigDecimal getSubstituicaoTributaria() { return substituicaoTributaria; }
    public void setSubstituicaoTributaria(BigDecimal value) { this.substituicaoTributaria = value; }
    public BigDecimal getCustoFixoPercentual() { return custoFixoPercentual; }
    public void setCustoFixoPercentual(BigDecimal value) { this.custoFixoPercentual = value; }
    public BigDecimal getValorFrete() { return valorFrete; }
    public void setValorFrete(BigDecimal value) { this.valorFrete = value; }
    public BigDecimal getDespesasOperacionaisPercentual() { return despesasOperacionaisPercentual; }
    public void setDespesasOperacionaisPercentual(BigDecimal value) { this.despesasOperacionaisPercentual = value; }
    public BigDecimal getOutrasDespesas() { return outrasDespesas; }
    public void setOutrasDespesas(BigDecimal value) { this.outrasDespesas = value; }
    public BigDecimal getCustoReal() { return custoReal; }
    public void setCustoReal(BigDecimal value) { this.custoReal = value; }
    public String getLocalizacao() { return localizacao; }
    public void setLocalizacao(String value) { this.localizacao = value; }
    public BigDecimal getIcmsDesonerado() { return icmsDesonerado; }
    public void setIcmsDesonerado(BigDecimal value) { this.icmsDesonerado = value; }
    public BigDecimal getMargemLucroPercentual() { return margemLucroPercentual; }
    public void setMargemLucroPercentual(BigDecimal value) { this.margemLucroPercentual = value; }
    public BigDecimal getDescontoMaximoPercentual() { return descontoMaximoPercentual; }
    public void setDescontoMaximoPercentual(BigDecimal value) { this.descontoMaximoPercentual = value; }
    public BigDecimal getPrecoVenda() { return precoVenda; }
    public void setPrecoVenda(BigDecimal value) { this.precoVenda = value; }
    public BigDecimal getComissaoPercentual() { return comissaoPercentual; }
    public void setComissaoPercentual(BigDecimal value) { this.comissaoPercentual = value; }

    public String getNotaFiscalNumero() {
        return notaFiscalNumero;
    }

    public void setNotaFiscalNumero(String notaFiscalNumero) {
        this.notaFiscalNumero = notaFiscalNumero;
    }

    public String getCertificadoQualidadeUrl() {
        return certificadoQualidadeUrl;
    }

    public void setCertificadoQualidadeUrl(String certificadoQualidadeUrl) {
        this.certificadoQualidadeUrl = certificadoQualidadeUrl;
    }

    public StatusEstoque getStatus() {
        return status;
    }

    public void setStatus(StatusEstoque status) {
        this.status = status;
    }

    public String getMotivoBloqueio() {
        return motivoBloqueio;
    }

    public void setMotivoBloqueio(String motivoBloqueio) {
        this.motivoBloqueio = motivoBloqueio;
    }

    public String getObservacoes() {
        return observacoes;
    }

    public void setObservacoes(String observacoes) {
        this.observacoes = observacoes;
    }

    public Long getUsuarioCadastro() {
        return usuarioCadastro;
    }

    public void setUsuarioCadastro(Long usuarioCadastro) {
        this.usuarioCadastro = usuarioCadastro;
    }
}
