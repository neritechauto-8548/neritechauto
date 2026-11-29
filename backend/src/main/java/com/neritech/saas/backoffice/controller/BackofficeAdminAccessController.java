package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeAdminAccessService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/backoffice/usuarios/administradores/{administradorId}/acesso")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('usuarios.editar')")
@Tag(name = "Backoffice — controle de acesso de administradores")
public class BackofficeAdminAccessController {
    private final BackofficeAdminAccessService service;

    public record AtualizarAcessoRequest(boolean ativo,
            @NotBlank @Size(min = 10, max = 1000) String justificativa,
            @NotBlank @Size(max = 128) String senhaAtual,
            @Pattern(regexp = "[0-9]{6}") String codigoMfa) {}

    @PutMapping
    @Operation(summary = "Ativar ou desativar uma conta com senha, novo código MFA e justificativa")
    public ResponseEntity<Void> atualizar(@PathVariable long administradorId,
            @Valid @RequestBody AtualizarAcessoRequest request,
            @AuthenticationPrincipal BackofficeIdentity administrador, HttpServletRequest requisicao) {
        service.atualizarAcesso(administradorId, request.ativo(), request.justificativa(),
                request.senhaAtual(), request.codigoMfa(), administrador,
                requisicao.getRemoteAddr(), requisicao.getHeader("User-Agent"));
        return ResponseEntity.noContent().build();
    }
}
