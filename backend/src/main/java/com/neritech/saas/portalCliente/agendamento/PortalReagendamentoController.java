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
public class PortalReagendamentoController {
    private final PortalEscopoService escopoService;
    private final PortalReagendamentoService service;

    public PortalReagendamentoController(PortalEscopoService escopoService, PortalReagendamentoService service) {
        this.escopoService = escopoService;
        this.service = service;
    }

    @GetMapping("/compromissos")
    public ResponseEntity<List<PortalAgendamentoCompromissoResposta>> listarCompromissos(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.listarCompromissos(escopo));
    }

    @GetMapping("/historico")
    public ResponseEntity<List<PortalAgendamentoHistoricoResposta>> listarHistorico(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.listarHistorico(escopo));
    }

    @GetMapping("/reagendamentos")
    public ResponseEntity<List<PortalReagendamentoResposta>> listarReagendamentos(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.listarPortal(escopo));
    }

    @PostMapping("/{agendamentoOriginalId}/reagendamentos")
    public ResponseEntity<PortalReagendamentoResposta> solicitar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long agendamentoOriginalId,
            @Valid @RequestBody PortalSolicitarReagendamentoRequest request) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(service.solicitar(escopo, principal, agendamentoOriginalId, request));
    }

    @PostMapping("/reagendamentos/{id}/aceitar")
    public ResponseEntity<PortalReagendamentoResposta> aceitar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long id,
            @Valid @RequestBody PortalAceitarReagendamentoRequest request) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.aceitar(escopo, id, request));
    }
}
