package com.neritech.saas.empresa.domain;

import com.neritech.saas.common.audit.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.hibernate.annotations.ColumnDefault;

import java.time.LocalDate;

@Entity
@Table(name = "empresa")
public class Empresa extends BaseEntity {

    @Column(name = "nome_fantasia", length = 255)
    private String nomeFantasia;

    @Column(name = "razao_social", length = 255)
    private String razaoSocial;

    @Column(name = "cnpj", length = 20, unique = true)
    private String cnpj;

    @Column(name = "tipo_pessoa", length = 2, nullable = false)
    private String tipoPessoa = "PJ";

    @Column(name = "cep_cadastro", length = 8)
    private String cepCadastro;

    @Column(name = "chave_stripe_ref", nullable = false, unique = true, columnDefinition = "uuid")
    private java.util.UUID chaveStripeRef = java.util.UUID.randomUUID();

    @Column(name = "isencao_cobranca_interna", nullable = false)
    private Boolean isencaoCobrancaInterna = false;

    @Column(name = "bloqueio_comercial_admin", nullable = false)
    private Boolean bloqueioComercialAdmin = false;

    @Column(name = "inscricao_estadual", length = 30)
    private String inscricaoEstadual;

    @Column(name = "inscricao_municipal", length = 30)
    private String inscricaoMunicipal;

    @Column(name = "email", length = 120)
    private String email;

    @Column(name = "telefone", length = 30)
    private String telefone;

    @Column(name = "celular_responsavel", length = 20)
    private String celularResponsavel;

    public String getCelularResponsavel() { return celularResponsavel; }
    public void setCelularResponsavel(String value) { this.celularResponsavel = value; }

    @Column(name = "site", length = 120)
    private String site;

    @Column(name = "data_abertura")
    private LocalDate dataAbertura;

    @Column(name = "observacoes", length = 2000)
    private String observacoes;

    @Column(name = "segmento", length = 50)
    private String segmento;

    @Column(name = "tipo_empresa", length = 40, nullable = false)
    private String tipoEmpresa = "MECANICA";

    @Column(name = "empresa_principal", nullable = false)
    private Boolean empresaPrincipal = true;

    @Column(name = "stripe_customer_id", length = 255)
    private String stripeCustomerId;

    @Column(name = "logo_path", length = 255)
    private String logoPath;

    @Column(name = "ativo", nullable = false)
    @ColumnDefault("true")
    private Boolean ativo = true;

    public String getNomeFantasia() {
        return nomeFantasia;
    }

    public void setNomeFantasia(String nomeFantasia) {
        this.nomeFantasia = nomeFantasia;
    }

    public String getRazaoSocial() {
        return razaoSocial;
    }

    public void setRazaoSocial(String razaoSocial) {
        this.razaoSocial = razaoSocial;
    }

    public String getCnpj() {
        return cnpj;
    }

    public void setCnpj(String cnpj) {
        this.cnpj = cnpj;
    }

    public String getTipoPessoa() { return tipoPessoa; }
    public void setTipoPessoa(String tipoPessoa) { this.tipoPessoa = tipoPessoa; }
    public String getCepCadastro() { return cepCadastro; }
    public void setCepCadastro(String cepCadastro) { this.cepCadastro = cepCadastro; }
    public java.util.UUID getChaveStripeRef() { return chaveStripeRef; }
    public void setChaveStripeRef(java.util.UUID chaveStripeRef) { this.chaveStripeRef = chaveStripeRef; }
    public Boolean getIsencaoCobrancaInterna() { return isencaoCobrancaInterna; }
    public void setIsencaoCobrancaInterna(Boolean value) { this.isencaoCobrancaInterna = value; }
    public Boolean getBloqueioComercialAdmin() { return bloqueioComercialAdmin; }
    public void setBloqueioComercialAdmin(Boolean value) { this.bloqueioComercialAdmin = value; }

    public String getInscricaoEstadual() {
        return inscricaoEstadual;
    }

    public void setInscricaoEstadual(String inscricaoEstadual) {
        this.inscricaoEstadual = inscricaoEstadual;
    }

    public String getInscricaoMunicipal() {
        return inscricaoMunicipal;
    }

    public void setInscricaoMunicipal(String inscricaoMunicipal) {
        this.inscricaoMunicipal = inscricaoMunicipal;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getTelefone() {
        return telefone;
    }

    public void setTelefone(String telefone) {
        this.telefone = telefone;
    }

    public String getSite() {
        return site;
    }

    public void setSite(String site) {
        this.site = site;
    }

    public LocalDate getDataAbertura() {
        return dataAbertura;
    }

    public void setDataAbertura(LocalDate dataAbertura) {
        this.dataAbertura = dataAbertura;
    }

    public String getObservacoes() {
        return observacoes;
    }

    public void setObservacoes(String observacoes) {
        this.observacoes = observacoes;
    }

    public Boolean getAtivo() {
        return ativo;
    }

    public void setAtivo(Boolean ativo) {
        this.ativo = ativo;
    }

    public String getSegmento() {
        return segmento;
    }

    public void setSegmento(String segmento) {
        this.segmento = segmento;
    }

    public String getTipoEmpresa() { return tipoEmpresa; }
    public void setTipoEmpresa(String tipoEmpresa) { this.tipoEmpresa = tipoEmpresa; }
    public Boolean getEmpresaPrincipal() { return empresaPrincipal; }
    public void setEmpresaPrincipal(Boolean empresaPrincipal) { this.empresaPrincipal = empresaPrincipal; }

    public String getStripeCustomerId() {
        return stripeCustomerId;
    }

    public void setStripeCustomerId(String stripeCustomerId) {
        this.stripeCustomerId = stripeCustomerId;
    }

    public String getLogoPath() {
        return logoPath;
    }

    public void setLogoPath(String logoPath) {
        this.logoPath = logoPath;
    }
}
