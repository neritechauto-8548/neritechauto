package com.neritech.saas.portalCliente.preferencia;

import com.fasterxml.jackson.databind.JsonNode;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/portal/preferencias")
public class PortalPreferenciasController {
    private final PortalPreferenciasService servico;

    public PortalPreferenciasController(PortalPreferenciasService servico) {
        this.servico = servico;
    }

    @GetMapping
    public ResponseEntity<PortalPreferenciasResposta> obter(
            @AuthenticationPrincipal PortalPrincipal principal) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(servico.obter(principal));
    }

    @PatchMapping
    public ResponseEntity<PortalPreferenciasResposta> alterar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestBody JsonNode requisicao) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(servico.alterar(principal, requisicao));
    }
}
