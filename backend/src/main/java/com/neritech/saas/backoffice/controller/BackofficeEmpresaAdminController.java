package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeEmpresaAdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/v1/backoffice/empresas/{empresaId}")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('empresas.editar')")
@Tag(name = "Backoffice — administração de empresas")
public class BackofficeEmpresaAdminController {
    private final BackofficeEmpresaAdminService service;

    public record JustificativaRequest(@NotBlank @Size(min = 10, max = 1000) String justificativa) {}

    @PostMapping("/bloquear-acesso")
    @Operation(summary = "Bloquear acesso comercial de uma empresa com justificativa")
    public ResponseEntity<Void> bloquear(@PathVariable long empresaId,
            @Valid @RequestBody JustificativaRequest request,
            @AuthenticationPrincipal BackofficeIdentity administrador, HttpServletRequest requisicao) {
        service.atualizarBloqueio(empresaId, true, request.justificativa(), administrador,
                requisicao.getRemoteAddr(), requisicao.getHeader("User-Agent"));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/liberar-acesso")
    @Operation(summary = "Liberar bloqueio comercial administrativo com justificativa")
    public ResponseEntity<Void> liberar(@PathVariable long empresaId,
            @Valid @RequestBody JustificativaRequest request,
            @AuthenticationPrincipal BackofficeIdentity administrador, HttpServletRequest requisicao) {
        service.atualizarBloqueio(empresaId, false, request.justificativa(), administrador,
                requisicao.getRemoteAddr(), requisicao.getHeader("User-Agent"));
        return ResponseEntity.noContent().build();
    }
}
