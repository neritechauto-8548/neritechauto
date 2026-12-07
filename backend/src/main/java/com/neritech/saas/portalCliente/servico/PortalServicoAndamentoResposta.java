package com.neritech.saas.portalCliente.servico;

import java.time.LocalDateTime;

public record PortalServicoAndamentoResposta(
        String ordemServico,
        String placa,
        String veiculo,
        Etapa etapa,
        LocalDateTime execucaoIniciadaEm,
        LocalDateTime prontoRetiradaEm,
        LocalDateTime previsaoEntrega) {

    public enum Etapa {
        AGUARDANDO_APROVACAO,
        AGUARDANDO_PECAS,
        EM_EXECUCAO,
        PRONTO_RETIRADA
    }
}
