package com.neritech.saas.empresa.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Schema(name = "EmpresaRequest", description = "Dados para criaÃ§Ã£o/atualizaÃ§Ã£o de empresa")
@JsonIgnoreProperties(ignoreUnknown = false)
public class EmpresaRequest {
    @Schema(description = "Nome fantasia", example = "Oficina ABC")
    @NotBlank
    @Size(max = 255)
    private String nomeFantasia;

    @Schema(description = "RazÃ£o social", example = "Oficina ABC LTDA")
    @NotBlank
    @Size(max = 255)
    private String razaoSocial;

    @Schema(description = "CPF ou CNPJ com ou sem máscara", example = "11.222.333/0001-81", requiredMode = Schema.RequiredMode.REQUIRED)
    @Pattern(regexp = "[a-zA-Z0-9./\\-\\s]+", message = "CPF ou CNPJ contém caracteres não permitidos")
    @Size(max = 20)
    private String cnpj;

    @Pattern(regexp = "PF|PJ", flags = Pattern.Flag.CASE_INSENSITIVE, message = "Tipo de pessoa inválido")
    private String tipoPessoa;

    @Pattern(regexp = "[0-9.\\-\\s]*", message = "CEP contém caracteres não permitidos")
    @Size(max = 9)
    private String cepCadastro;

    @Schema(description = "InscriÃ§Ã£o estadual", example = "1234567890")
    @Size(max = 30)
    private String inscricaoEstadual;

    @Schema(description = "InscriÃ§Ã£o municipal", example = "987654321")
    @Size(max = 30)
    private String inscricaoMunicipal;

    @Schema(description = "E-mail de contato", example = "contato@oficinaabc.com")
    @Size(max = 120)
    private String email;

    @Schema(description = "Telefone de contato", example = "(11) 99999-9999")
    @Size(max = 30)
    private String telefone;

    @Schema(description = "Site da empresa", example = "https://oficinaabc.com")
    @Size(max = 120)
    private String site;

    @Schema(description = "Data de abertura", example = "2020-01-01")
    @PastOrPresent(message = "A data de abertura não pode ser futura")
    private LocalDate dataAbertura;

    @Schema(description = "ObservaÃ§Ãµes gerais", example = "Atende veÃ­culos leves e utilitÃ¡rios")
    @Size(max = 2000)
    private String observacoes;

    @Schema(description = "Indicador de ativo", example = "true")
    private Boolean ativo;

    @Schema(description = "Caminho da logomarca", example = "uploads/logomarcas/logo.png")
    @Size(max = 255)
    private String logoPath;

    @Schema(description = "Versão para controle de concorrência")
    private Integer versao;

    @Size(max = 40)
    private String tipoEmpresa;

    private Boolean empresaPrincipal;
    @jakarta.validation.constraints.Size(max = 30)
    private List<@jakarta.validation.Valid ContatoEmpresaRequest> contatos;

    public String getNomeFantasia() {
        return nomeFantasia;
    }

    public void setNomeFantasia(String nomeFantasia) {
        this.nomeFantasia = aparar(nomeFantasia);
    }

    public String getRazaoSocial() {
        return razaoSocial;
    }

    public void setRazaoSocial(String razaoSocial) {
        this.razaoSocial = aparar(razaoSocial);
    }

    public String getCnpj() {
        return cnpj;
    }

    public void setCnpj(String cnpj) {
        String valor = aparar(cnpj);
        this.cnpj = valor == null || valor.isEmpty() ? null : valor;
    }

    public String getTipoPessoa() { return tipoPessoa; }
    public void setTipoPessoa(String tipoPessoa) { this.tipoPessoa = aparar(tipoPessoa); }
    public String getCepCadastro() { return cepCadastro; }
    public void setCepCadastro(String cepCadastro) { this.cepCadastro = aparar(cepCadastro); }

    public String getInscricaoEstadual() {
        return inscricaoEstadual;
    }

    public void setInscricaoEstadual(String inscricaoEstadual) {
        this.inscricaoEstadual = aparar(inscricaoEstadual);
    }

    public String getInscricaoMunicipal() {
        return inscricaoMunicipal;
    }

    public void setInscricaoMunicipal(String inscricaoMunicipal) {
        this.inscricaoMunicipal = aparar(inscricaoMunicipal);
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        String normalizado = aparar(email);
        this.email = normalizado == null || normalizado.isEmpty()
                ? null : normalizado.toLowerCase(Locale.ROOT);
    }

    public String getTelefone() {
        return telefone;
    }

    public void setTelefone(String telefone) {
        this.telefone = aparar(telefone);
    }

    public String getSite() {
        return site;
    }

    public void setSite(String site) {
        this.site = aparar(site);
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
        this.observacoes = aparar(observacoes);
    }

    public Boolean getAtivo() {
        return ativo;
    }

    public void setAtivo(Boolean ativo) {
        this.ativo = ativo;
    }

    public String getLogoPath() {
        return logoPath;
    }

    public void setLogoPath(String logoPath) {
        this.logoPath = logoPath;
    }
    public Integer getVersao() {
        return versao;
    }

    public void setVersao(Integer versao) {
        this.versao = versao;
    }

    public String getTipoEmpresa() { return tipoEmpresa; }
    public void setTipoEmpresa(String tipoEmpresa) { this.tipoEmpresa = aparar(tipoEmpresa); }
    public Boolean getEmpresaPrincipal() { return empresaPrincipal; }
    public void setEmpresaPrincipal(Boolean empresaPrincipal) { this.empresaPrincipal = empresaPrincipal; }
    public List<ContatoEmpresaRequest> getContatos() { return contatos; }
    public void setContatos(List<ContatoEmpresaRequest> contatos) { this.contatos = contatos; }

    private static String aparar(String valor) {
        return valor == null ? null : valor.trim();
    }
}
