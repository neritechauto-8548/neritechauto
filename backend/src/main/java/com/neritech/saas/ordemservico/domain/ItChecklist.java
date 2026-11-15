package com.neritech.saas.ordemservico.domain;

import com.neritech.saas.common.audit.BaseEntity;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity(name = "OrdemServicoItChecklist")
@Table(name = "it_checklist")
public class ItChecklist extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_check_list", nullable = false)
    private Checklist checklist;

    @NotBlank
    @Size(max = 255)
    @Column(name = "ds_itchecklist", nullable = false, length = 255)
    private String dsItChecklist;

    @Column(name = "prioridade", nullable = false, length = 10)
    private String prioridade = "ALTA";

    @Column(name = "produto_id")
    private Long produtoId;

    @Column(name = "servico_id")
    private Long servicoId;

    public Checklist getChecklist() {
        return checklist;
    }

    public void setChecklist(Checklist checklist) {
        this.checklist = checklist;
    }

    public String getDsItChecklist() {
        return dsItChecklist;
    }

    public void setDsItChecklist(String dsItChecklist) {
        this.dsItChecklist = dsItChecklist;
    }

    public String getPrioridade() { return prioridade; }
    public void setPrioridade(String prioridade) { this.prioridade = prioridade; }
    public Long getProdutoId() { return produtoId; }
    public void setProdutoId(Long produtoId) { this.produtoId = produtoId; }
    public Long getServicoId() { return servicoId; }
    public void setServicoId(Long servicoId) { this.servicoId = servicoId; }
}
