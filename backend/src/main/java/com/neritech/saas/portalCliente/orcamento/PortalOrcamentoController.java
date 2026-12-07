package com.neritech.saas.portalCliente.orcamento;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import java.util.UUID;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/v1/portal/orcamentos")
public class PortalOrcamentoController {
    private final PortalEscopoService escopoService;
    private final PortalOrcamentoService orcamentoService;

    public PortalOrcamentoController(PortalEscopoService escopoService, PortalOrcamentoService orcamentoService) {
        this.escopoService = escopoService;
        this.orcamentoService = orcamentoService;
    }

    @GetMapping
    public ResponseEntity<PortalOrcamentosPaginaResposta> listar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(orcamentoService.listar(escopo, page, size, status, q));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PortalOrcamentoDetalheResposta> obter(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long id) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(orcamentoService.obter(escopo, id));
    }

    @PostMapping("/{id}/decisao")
    public ResponseEntity<PortalDecisaoOrcamentoResposta> decidir(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @RequestHeader(value = "Idempotency-Key", required = false) String chaveIdempotencia,
            @PathVariable long id,
            @Valid @RequestBody PortalDecisaoOrcamentoRequest request) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.status(HttpStatus.OK).cacheControl(CacheControl.noStore())
                .body(orcamentoService.decidir(escopo, principal, id, chaveIdempotencia, request));
    }

    @GetMapping("/recibos/{recibo}")
    public ResponseEntity<PortalComprovanteOrcamentoResposta> comprovante(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable UUID recibo) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(orcamentoService.comprovante(escopo, principal, recibo));
    }

    @GetMapping(value = "/recibos/{recibo}/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> comprovantePdf(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable UUID recibo) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        byte[] pdf = orcamentoService.comprovantePdf(escopo, principal, recibo);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=portal-orcamento-" + recibo + ".pdf")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }
}
