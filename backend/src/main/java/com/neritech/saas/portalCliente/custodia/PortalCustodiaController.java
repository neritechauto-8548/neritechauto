package com.neritech.saas.portalCliente.custodia;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/portal/veiculos")
public class PortalCustodiaController {
    private final PortalEscopoService escopoService;
    private final PortalCustodiaService custodiaService;

    public PortalCustodiaController(PortalEscopoService escopoService, PortalCustodiaService custodiaService) {
        this.escopoService = escopoService;
        this.custodiaService = custodiaService;
    }

    @GetMapping("/{veiculoId}/recepcoes")
    public ResponseEntity<PortalHistoricoRecepcoesResposta> listarRecepcoes(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long veiculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(custodiaService.listarRecepcoes(escopo, veiculoId));
    }

    @GetMapping("/{veiculoId}/entregas")
    public ResponseEntity<PortalHistoricoEntregasResposta> listarEntregas(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long veiculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(custodiaService.listarEntregas(escopo, veiculoId));
    }

    @GetMapping(value = "/{veiculoId}/recepcoes/{eventoId}/comprovante.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> comprovanteEntradaPdf(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long veiculoId,
            @PathVariable long eventoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        byte[] pdf = custodiaService.gerarComprovanteEntrada(escopo, veiculoId, eventoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=portal-comprovante-entrada-" + eventoId + ".pdf")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    @GetMapping(value = "/{veiculoId}/entregas/{eventoId}/comprovante.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> comprovanteEntregaPdf(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long veiculoId,
            @PathVariable long eventoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        byte[] pdf = custodiaService.gerarComprovanteEntrega(escopo, veiculoId, eventoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=portal-comprovante-entrega-" + eventoId + ".pdf")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }
}
