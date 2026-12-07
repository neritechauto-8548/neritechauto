package com.neritech.saas.portalCliente.orcamento;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record PortalComprovanteOrcamentoResposta(
        String recibo,
        String numero,
        int numeroRevisao,
        String oficina,
        String veiculo,
        String placa,
        String problemaRelatado,
        BigDecimal totalServicos,
        BigDecimal totalPecas,
        BigDecimal totalDesconto,
        BigDecimal valorTotal,
        String resultado,
        Instant decididoEm,
        String autorNome,
        String autorEmail,
        String snapshotSha256,
        String payloadSha256,
        List<Item> itens) {

    public record Item(
            String id,
            String tipo,
            String descricao,
            BigDecimal quantidade,
            BigDecimal valorUnitario,
            BigDecimal valorTotal,
            String decisao,
            String motivoRecusa) {
    }
}
