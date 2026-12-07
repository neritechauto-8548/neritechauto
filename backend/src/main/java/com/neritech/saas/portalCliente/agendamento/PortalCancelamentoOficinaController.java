package com.neritech.saas.portalCliente.agendamento;

import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/agendamentos/cancelamentos-portal")
public class PortalCancelamentoOficinaController {
    private final PortalCancelamentoService service;

    public PortalCancelamentoOficinaController(PortalCancelamentoService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_VISUALIZAR')")
    public ResponseEntity<List<PortalCancelamentoOficinaResposta>> listar() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.listarOficina());
    }

    @PatchMapping("/{id}/confirmar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<PortalCancelamentoOficinaResposta> confirmar(@PathVariable long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.confirmar(id));
    }

    @PatchMapping("/{id}/recusar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<PortalCancelamentoOficinaResposta> recusar(@PathVariable long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.recusar(id));
    }
}
