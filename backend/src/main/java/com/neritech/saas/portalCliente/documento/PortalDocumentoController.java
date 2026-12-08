package com.neritech.saas.portalCliente.documento;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/v1/portal/documentos")
public class PortalDocumentoController {
    private final PortalEscopoService escopoService;
    private final PortalDocumentoService documentoService;

    public PortalDocumentoController(PortalEscopoService escopoService, PortalDocumentoService documentoService) {
        this.escopoService = escopoService;
        this.documentoService = documentoService;
    }

    @GetMapping
    public ResponseEntity<PortalDocumentosPaginaResposta> listar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String veiculoId,
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataDe,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataAte,
            @RequestParam(required = false) String q) {
        String idVeiculo = null;
        if (veiculoId != null && !veiculoId.isBlank()) {
            if (!veiculoId.matches("[1-9]\\d{0,18}")) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "O veículo informado não é válido.");
            }
            try {
                idVeiculo = Long.toString(Long.parseLong(veiculoId));
            } catch (NumberFormatException e) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "O veículo informado não é válido.");
            }
        }
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(documentoService.listar(escopo, principal, page, size, idVeiculo, tipo, dataDe, dataAte, q));
    }

    @GetMapping("/revisoes/{revisaoId}/pdf")
    public ResponseEntity<byte[]> pdfVersaoPublicada(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long revisaoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        byte[] pdf = documentoService.pdfVersaoPublicada(escopo, revisaoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=orcamento-versao-" + revisaoId + ".pdf")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    @GetMapping("/pagamentos/{pagamentoId}/pdf")
    public ResponseEntity<byte[]> comprovantePagamento(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long pagamentoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        byte[] pdf = documentoService.comprovantePagamento(escopo, pagamentoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=comprovante-pagamento-" + pagamentoId + ".pdf")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }
}
