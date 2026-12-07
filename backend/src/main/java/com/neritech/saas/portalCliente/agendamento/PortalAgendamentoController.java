package com.neritech.saas.portalCliente.agendamento;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/portal/agendamentos/solicitacoes")
public class PortalAgendamentoController {
    private final PortalEscopoService escopoService;
    private final PortalAgendamentoService agendamentoService;

    public PortalAgendamentoController(PortalEscopoService escopoService, PortalAgendamentoService agendamentoService) {
        this.escopoService = escopoService;
        this.agendamentoService = agendamentoService;
    }

    @GetMapping
    public ResponseEntity<List<PortalSolicitacaoAgendamentoResposta>> listar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(agendamentoService.listar(escopo));
    }

    @PostMapping
    public ResponseEntity<PortalSolicitacaoAgendamentoResposta> solicitar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @Valid @RequestBody PortalSolicitacaoAgendamentoRequest request) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore())
                .body(agendamentoService.solicitar(escopo, principal, request));
    }
}
