package com.neritech.saas.financeiro.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "configuracoes_boleto_mensagens", uniqueConstraints =
        @UniqueConstraint(name = "uk_configuracao_boleto_mensagem", columnNames = {"configuracao_boleto_id", "sequencia"}))
@Getter
@Setter
public class ConfiguracaoBoletoMensagem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "configuracao_boleto_id", nullable = false)
    private Long configuracaoBoletoId;

    @Column(name = "sequencia", nullable = false)
    private Integer sequencia;

    @Column(name = "mensagem", nullable = false, length = 500)
    private String mensagem;
}
