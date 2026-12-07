package com.neritech.saas.portalCliente.servico;

import java.time.LocalDateTime;

public record PortalServicoAndamentoResposta(
        String ordemServico,
        String placa,
        String veiculo,
        Etapa etapa,
        LocalDateTime execucaoIniciadaEm) {

    public enum Etapa {
        AGUARDANDO_APROVACAO,
        AGUARDANDO_PECAS,
        EM_EXECUCAO
    }
}
