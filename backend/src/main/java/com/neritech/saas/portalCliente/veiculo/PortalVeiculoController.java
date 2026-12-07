package com.neritech.saas.portalCliente.veiculo;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/portal/veiculos")
public class PortalVeiculoController {
    private final PortalEscopoService escopoService;
    private final PortalVeiculoService veiculoService;

    public PortalVeiculoController(PortalEscopoService escopoService, PortalVeiculoService veiculoService) {
        this.escopoService = escopoService;
        this.veiculoService = veiculoService;
    }

    @GetMapping
    public ResponseEntity<PortalVeiculosPaginaResposta> listar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String busca) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(veiculoService.listar(escopo, page, size, busca));
    }
}
