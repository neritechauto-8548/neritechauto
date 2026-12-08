package com.neritech.saas.portalCliente.preferencia;

import java.util.List;

public record PortalPreferenciasResposta(int versao, List<Item> itens) {
    public record Item(String finalidade, String canal, boolean habilitada) { }
}
