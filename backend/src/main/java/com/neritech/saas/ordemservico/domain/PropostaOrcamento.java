package com.neritech.saas.ordemservico.domain;

import com.neritech.saas.cliente.domain.Cliente;
import com.neritech.saas.common.tenancy.TenantEntity;
import com.neritech.saas.veiculo.domain.Veiculo;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "propostas_orcamento", uniqueConstraints = @UniqueConstraint(
        name = "uk_propostas_orcamento_empresa_numero", columnNames = {"empresa_id", "numero_proposta"}))
@Getter @Setter @NoArgsConstructor
public class PropostaOrcamento extends TenantEntity {
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "cliente_id", nullable = false)
    private Cliente cliente;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "veiculo_id", nullable = false)
    private Veiculo veiculo;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "ordem_servico_id")
    private OrdemServico ordemServico;
    @Column(name = "numero_proposta", nullable = false, length = 30)
    private String numeroProposta;
    @Column(name = "status", nullable = false, length = 24)
    private String status = "RASCUNHO";
    @Column(name = "problema_relatado", columnDefinition = "TEXT")
    private String problemaRelatado;
    @Column(name = "total_servicos", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalServicos = BigDecimal.ZERO;
    @Column(name = "total_pecas", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalPecas = BigDecimal.ZERO;
    @Column(name = "total_desconto", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalDesconto = BigDecimal.ZERO;
    @Column(name = "valor_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorTotal = BigDecimal.ZERO;
    @Column(name = "revisao_atual", nullable = false)
    private int revisaoAtual;
    @Column(name = "token_cliente_hash", unique = true, length = 64)
    private String tokenClienteHash;
    @Column(name = "token_expira_em")
    private LocalDateTime tokenExpiraEm;
    @Column(name = "data_envio")
    private LocalDateTime dataEnvio;
    @Column(name = "data_resposta")
    private LocalDateTime dataResposta;
    @Column(name = "aprovado_por_cliente", length = 255)
    private String aprovadoPorCliente;
    @Column(name = "documento_cliente", length = 20)
    private String documentoCliente;
    @Column(name = "ip_resposta", length = 45)
    private String ipResposta;
    @OneToMany(mappedBy = "proposta", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("ordem ASC, id ASC")
    private List<ItemPropostaOrcamento> itens = new ArrayList<>();
}
