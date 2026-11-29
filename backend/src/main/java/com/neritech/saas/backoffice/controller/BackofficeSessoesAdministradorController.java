package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeSessaoAdministrador;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeSessoesAdministradorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/v1/backoffice/usuarios/administradores/{administradorId}/sessoes")
@RequiredArgsConstructor
@Tag(name = "Backoffice — sessões de administradores")
public class BackofficeSessoesAdministradorController {
    private final BackofficeSessoesAdministradorService service;

    public record RevogarRequest(@NotBlank @Size(min = 10, max = 1000) String justificativa,
                                 @NotBlank @Size(max = 128) String senhaAtual,
                                 @NotBlank @Pattern(regexp = "[0-9]{6}") String codigoMfa) {}

    @GetMapping
    @PreAuthorize("hasAuthority('usuarios.visualizar')")
    @Operation(summary = "Listar as sessões administrativas de uma conta")
    public List<BackofficeSessaoAdministrador> listar(@PathVariable long administradorId) {
        return service.listar(administradorId);
    }

    @PostMapping("/{sessaoId}/revogar")
    @PreAuthorize("hasAuthority('usuarios.editar')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revogar uma sessão administrativa específica com reautenticação")
    public void revogar(@PathVariable long administradorId, @PathVariable UUID sessaoId,
                        @Valid @RequestBody RevogarRequest request,
                        @AuthenticationPrincipal BackofficeIdentity administrador) {
        service.revogar(administradorId, sessaoId, request.justificativa(), request.senhaAtual(),
                request.codigoMfa(), administrador);
    }
}
