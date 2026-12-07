package com.neritech.saas.portalCliente.custodia;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.core.io.Resource;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/portal/veiculos")
public class PortalPatioMidiaController {
    private final PortalEscopoService escopoService;
    private final PortalPatioMidiaService midiaService;

    public PortalPatioMidiaController(PortalEscopoService escopoService, PortalPatioMidiaService midiaService) {
        this.escopoService = escopoService;
        this.midiaService = midiaService;
    }

    @GetMapping("/{veiculoId}/midias")
    public ResponseEntity<List<PortalPatioMidiaService.PortalVeiculoMidiaResposta>> listar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long veiculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(midiaService.listar(escopo, veiculoId));
    }

    @GetMapping("/{veiculoId}/midias/{midiaId}/arquivo")
    public ResponseEntity<Resource> baixar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long veiculoId,
            @PathVariable long midiaId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        var arquivo = midiaService.baixar(escopo, veiculoId, midiaId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"midia-" + midiaId + extensao(arquivo.tipoMime()) + "\"")
                .contentType(MediaType.parseMediaType(arquivo.tipoMime()))
                .body(arquivo.recurso());
    }

    private static String extensao(String tipoMime) {
        return switch (tipoMime) {
            case "image/png" -> ".png";
            case "image/jpeg" -> ".jpg";
            case "image/webp" -> ".webp";
            case "video/mp4" -> ".mp4";
            default -> "";
        };
    }
}
