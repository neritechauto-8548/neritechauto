package com.neritech.saas.portalCliente.agendamento;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/portal/agendamentos")
public class PortalCancelamentoController {
    private final PortalEscopoService escopoService;
    private final PortalCancelamentoService service;

    public PortalCancelamentoController(PortalEscopoService escopoService, PortalCancelamentoService service) {
        this.escopoService = escopoService;
        this.service = service;
    }

    @GetMapping("/cancelamentos")
    public ResponseEntity<List<PortalCancelamentoResposta>> listar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.listarPortal(escopo));
    }

    @PostMapping("/{agendamentoId}/cancelamentos")
    public ResponseEntity<PortalCancelamentoResposta> solicitar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long agendamentoId,
            @Valid @RequestBody(required = false) PortalCancelamentoRequest request) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(service.solicitar(escopo, principal, agendamentoId, request));
    }
}
