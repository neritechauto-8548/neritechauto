package com.neritech.saas.portalCliente.servico;

public record PortalServicoAndamentoResposta(
        String ordemServico,
        String placa,
        String veiculo,
        Etapa etapa) {

    public enum Etapa {
        AGUARDANDO_APROVACAO,
        AGUARDANDO_PECAS
    }
}
