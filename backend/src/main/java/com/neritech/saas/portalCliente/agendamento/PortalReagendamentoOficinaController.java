package com.neritech.saas.portalCliente.agendamento;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/agendamentos/reagendamentos-portal")
public class PortalReagendamentoOficinaController {
    private final PortalReagendamentoService service;

    public PortalReagendamentoOficinaController(PortalReagendamentoService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_VISUALIZAR')")
    public ResponseEntity<List<PortalReagendamentoOficinaResposta>> listar() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.listarOficina());
    }

    @PostMapping("/{id}/confirmar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<PortalReagendamentoOficinaResposta> confirmar(
            @PathVariable long id, @Valid @RequestBody PortalConfirmarReagendamentoRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.confirmar(id, request));
    }

    @PostMapping("/{id}/contraproposta")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<PortalReagendamentoOficinaResposta> contrapropor(
            @PathVariable long id, @Valid @RequestBody PortalContraproporReagendamentoRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.contrapropor(id, request));
    }

    @PatchMapping("/{id}/recusar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<PortalReagendamentoOficinaResposta> recusar(@PathVariable long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.recusar(id));
    }
}
