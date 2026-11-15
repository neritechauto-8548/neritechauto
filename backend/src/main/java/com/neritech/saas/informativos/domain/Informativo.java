package com.neritech.saas.informativos.domain;

import com.neritech.saas.common.tenancy.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "informativos")
@Getter
@Setter
@NoArgsConstructor
public class Informativo extends TenantEntity {
    @Column(name = "data_informativo", nullable = false)
    private LocalDate dataInformativo;

    @Column(name = "mensagem", nullable = false, length = 1000)
    private String mensagem;

    @Column(name = "criador_id", nullable = false)
    private Long criadorId;

    @Column(name = "responsavel_id", nullable = false)
    private Long responsavelId;
}
