package com.neritech.saas.fiscal.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.experimental.SuperBuilder;

import java.time.LocalDateTime;
import java.time.LocalDate;

@Data
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(callSuper = true)
@Entity
@Table(name = "certificados_digitais")
public class CertificadoDigital extends TenantEntity {

    @Column(name = "nome_certificado", nullable = false)
    private String nomeArquivo;

    @Column(name = "data_vencimento", nullable = false)
    private LocalDate vencimento;

    private String emissor;

    @Column(name = "numero_serie")
    private String serialNumber;

    private boolean ativo = true;

    public String getNomeArquivo() {
        return this.nomeArquivo;
    }
    public void setNomeArquivo(String nomeArquivo) {
        this.nomeArquivo = nomeArquivo;
    }
    public LocalDateTime getDataValidade() {
        return vencimento.atStartOfDay();
    }
    public String getEmissor() {
        return this.emissor;
    }
    public void setEmissor(String emissor) {
        this.emissor = emissor;
    }
    public String getSerialNumber() {
        return this.serialNumber;
    }
    public void setSerialNumber(String serialNumber) {
        this.serialNumber = serialNumber;
    }

    public boolean isAtivo() {
        return this.ativo;
    }

    public void setAtivo(boolean ativo) {
        this.ativo = ativo;
    }
}
