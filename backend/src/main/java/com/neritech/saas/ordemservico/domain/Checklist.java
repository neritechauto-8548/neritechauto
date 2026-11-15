package com.neritech.saas.ordemservico.domain;

import com.neritech.saas.common.audit.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "checklist")
public class Checklist extends BaseEntity {

    @NotNull
    @Column(name = "id_empresa", nullable = false)
    private Long empresaId;

    @NotBlank
    @Size(max = 255)
    @Column(name = "ds_checklist", nullable = false, length = 255)
    private String dsChecklist;

    @Size(max = 500)
    @Column(name = "url_imagem", length = 500)
    private String urlImagem;

    @NotBlank
    @Column(name = "tipo_veiculo", nullable = false, length = 30)
    private String tipoVeiculo = "CARRO";

    @Column(name = "exibir_valores_compartilhamento", nullable = false)
    private boolean exibirValoresCompartilhamento;

    public Long getEmpresaId() {
        return empresaId;
    }

    public void setEmpresaId(Long empresaId) {
        this.empresaId = empresaId;
    }

    public String getDsChecklist() {
        return dsChecklist;
    }

    public void setDsChecklist(String dsChecklist) {
        this.dsChecklist = dsChecklist;
    }

    public String getUrlImagem() {
        return urlImagem;
    }

    public void setUrlImagem(String urlImagem) {
        this.urlImagem = urlImagem;
    }

    public String getTipoVeiculo() { return tipoVeiculo; }
    public void setTipoVeiculo(String tipoVeiculo) { this.tipoVeiculo = tipoVeiculo; }
    public boolean isExibirValoresCompartilhamento() { return exibirValoresCompartilhamento; }
    public void setExibirValoresCompartilhamento(boolean exibirValoresCompartilhamento) { this.exibirValoresCompartilhamento = exibirValoresCompartilhamento; }
}

