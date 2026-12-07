package com.neritech.saas.portalCliente.agendamento;

import jakarta.validation.Valid;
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

import java.util.List;

@RestController
@RequestMapping("/v1/agendamentos/solicitacoes-portal")
public class PortalAgendamentoOficinaController {
    private final PortalAgendamentoOficinaService service;

    public PortalAgendamentoOficinaController(PortalAgendamentoOficinaService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_VISUALIZAR')")
    public ResponseEntity<List<PortalAgendamentoOficinaResposta>> listar() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.listar());
    }

    @PostMapping("/{id}/confirmar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<PortalAgendamentoOficinaResposta> confirmar(
            @PathVariable long id, @Valid @RequestBody PortalAgendamentoConfirmarOficinaRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.confirmar(id, request));
    }

    @PatchMapping("/{id}/recusar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<PortalAgendamentoOficinaResposta> recusar(@PathVariable long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.recusar(id));
    }

    @PostMapping("/{id}/contraproposta")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<PortalAgendamentoOficinaResposta> proporContraproposta(
            @PathVariable long id, @Valid @RequestBody PortalAgendamentoProporContrapropostaRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.proporContraproposta(id, request));
    }
}
