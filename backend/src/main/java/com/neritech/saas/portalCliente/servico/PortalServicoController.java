package com.neritech.saas.portalCliente.servico;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/portal/servicos")
public class PortalServicoController {
    private final PortalEscopoService escopoService;
    private final PortalServicoService servicoService;

    public PortalServicoController(PortalEscopoService escopoService, PortalServicoService servicoService) {
        this.escopoService = escopoService;
        this.servicoService = servicoService;
    }

    @GetMapping("/andamentos")
    public ResponseEntity<List<PortalServicoAndamentoResposta>> listarAndamentosPendentes(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(servicoService.listarAndamentosPendentes(escopo));
    }

    @GetMapping("/ultimo")
    public ResponseEntity<PortalUltimoServicoResposta> consultarUltimoServico(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(servicoService.consultarUltimoServico(escopo));
    }

    @GetMapping("/diagnosticos")
    public ResponseEntity<List<PortalDiagnosticoResposta>> listarDiagnosticos(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(servicoService.listarDiagnosticos(escopo));
    }

    @GetMapping("/veiculos/{veiculoId}/diagnosticos")
    public ResponseEntity<List<PortalDiagnosticoResposta>> listarDiagnosticosDoVeiculo(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long veiculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(servicoService.listarDiagnosticosDoVeiculo(escopo, veiculoId));
    }
}
