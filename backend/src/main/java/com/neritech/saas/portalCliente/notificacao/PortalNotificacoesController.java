package com.neritech.saas.portalCliente.notificacao;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/portal/notificacoes")
public class PortalNotificacoesController {
    private final PortalEscopoService escopoService;
    private final PortalNotificacoesService notificacoesService;

    public PortalNotificacoesController(PortalEscopoService escopoService,
                                        PortalNotificacoesService notificacoesService) {
        this.escopoService = escopoService;
        this.notificacoesService = notificacoesService;
    }

    @GetMapping
    public ResponseEntity<PortalNotificacoesPaginaResposta> listar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Boolean lida) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(notificacoesService.listar(escopo, page, size, lida));
    }

    @PostMapping("/{id}/ler")
    public ResponseEntity<Void> marcarLida(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long id) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        notificacoesService.marcarLida(escopo, id);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
