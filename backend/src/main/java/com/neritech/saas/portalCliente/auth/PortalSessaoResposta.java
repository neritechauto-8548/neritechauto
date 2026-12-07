package com.neritech.saas.portalCliente.auth;

import java.time.Instant;
import java.util.List;

public record PortalSessaoResposta(PortalContaResposta conta, Instant expiraEm,
                                  List<PortalOficinaResposta> oficinas) {
    public PortalSessaoResposta {
        oficinas = List.copyOf(oficinas);
    }
}
