package com.neritech.saas.financeiro.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_boletos_arquivos")
@Getter
@Setter
public class BoletoArquivo {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "empresa_id", nullable = false)
    private Long empresaId;
    @Column(name = "tipo", nullable = false, length = 20)
    private String tipo;
    @Column(name = "nome_arquivo", nullable = false, length = 255)
    private String nomeArquivo;
    @Column(name = "quantidade_registros", nullable = false)
    private Integer quantidadeRegistros = 0;
    @Column(name = "resumo", length = 1000)
    private String resumo;
    @Column(name = "data_cadastro", nullable = false)
    private LocalDateTime dataCadastro = LocalDateTime.now();
    @Column(name = "criado_por")
    private Long criadoPor;
}
