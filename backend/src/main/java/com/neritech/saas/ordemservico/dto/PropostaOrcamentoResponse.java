package com.neritech.saas.ordemservico.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PropostaOrcamentoResponse(Long id, String numeroProposta, Long clienteId, String clienteNome,
        String empresaNome,
        Long veiculoId, String placa, String veiculoNome, String status, int numeroRevisao, String problemaRelatado,
        BigDecimal totalServicos, BigDecimal totalPecas, BigDecimal totalDesconto, BigDecimal valorTotal,
        LocalDateTime dataCadastro, LocalDateTime dataEnvio, LocalDateTime dataResposta,
        Long ordemServicoId, String numeroOS, List<Item> itens) {
    public record Item(Long id, Long itemPaiId, String tipoItem, Long servicoId, Long produtoId,
            String descricao, BigDecimal quantidade, BigDecimal valorUnitario, BigDecimal descontoPercentual,
            BigDecimal descontoValor, BigDecimal valorFinal, Integer tempoPrevistoMinutos,
            boolean temporario, String respostaCliente, String motivoRejeicao) {}
}
