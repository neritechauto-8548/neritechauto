package com.neritech.saas.portalCliente.auth;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/clientes/{clienteId}/acesso-portal")
public class PortalConviteAdminController {
    private final PortalConviteService conviteService;

    public PortalConviteAdminController(PortalConviteService conviteService) {
        this.conviteService = conviteService;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','perm_cliente_visualizar_clientes','CLIENTE_EDITAR','perm_cliente_editar_clientes')")
    public ResponseEntity<List<PortalVinculoResposta>> listar(@PathVariable Long clienteId) {
        return ResponseEntity.ok(conviteService.listar(clienteId));
    }

    @PostMapping("/convites")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('CLIENTE_EDITAR','perm_cliente_editar_clientes')")
    public ResponseEntity<PortalConviteCriadoResposta> criar(@PathVariable Long clienteId,
                                                              @Valid @RequestBody PortalConviteCriarRequest request) {
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(conviteService.criar(clienteId, request));
    }

    @PatchMapping("/{vinculoId}/estado")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('CLIENTE_EDITAR','perm_cliente_editar_clientes')")
    public ResponseEntity<PortalVinculoResposta> alterarEstado(@PathVariable Long clienteId,
                                                                @PathVariable Long vinculoId,
                                                                @Valid @RequestBody PortalVinculoEstadoRequest request) {
        return ResponseEntity.ok(conviteService.alterarEstado(clienteId, vinculoId, request));
    }
}
