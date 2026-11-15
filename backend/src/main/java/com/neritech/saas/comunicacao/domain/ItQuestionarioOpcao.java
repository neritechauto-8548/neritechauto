package com.neritech.saas.comunicacao.domain;

import com.neritech.saas.common.audit.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "it_questionario_opcoes")
public class ItQuestionarioOpcao extends BaseEntity {
    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pergunta_id", nullable = false)
    private ItQuestionario pergunta;

    @NotBlank
    @Size(max = 120)
    @Column(name = "ds_opcao", nullable = false, length = 120)
    private String descricao;

    @NotNull
    @Column(name = "sequencia", nullable = false)
    private Integer sequencia;

    public ItQuestionario getPergunta() { return pergunta; }
    public void setPergunta(ItQuestionario pergunta) { this.pergunta = pergunta; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
    public Integer getSequencia() { return sequencia; }
    public void setSequencia(Integer sequencia) { this.sequencia = sequencia; }
}
