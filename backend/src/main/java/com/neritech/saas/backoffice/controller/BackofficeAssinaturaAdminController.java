package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeAssinaturaAdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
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

@RestController
@RequestMapping("/v1/backoffice/empresas/{empresaId}/assinatura")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('assinaturas.editar')")
@Tag(name = "Backoffice — administração de assinaturas")
public class BackofficeAssinaturaAdminController {
    private final BackofficeAssinaturaAdminService service;

    public record JustificativaRequest(@NotBlank @Size(min = 10, max = 1000) String justificativa) {}

    @PostMapping("/cancelar-periodo")
    @Operation(summary = "Agendar cancelamento da assinatura ao final do período atual")
    public ResponseEntity<Void> cancelarAoFimDoPeriodo(@PathVariable long empresaId,
            @Valid @RequestBody JustificativaRequest request,
            @AuthenticationPrincipal BackofficeIdentity administrador, HttpServletRequest requisicao) {
        service.cancelarAoFimDoPeriodo(empresaId, request.justificativa(), administrador,
                requisicao.getRemoteAddr(), requisicao.getHeader("User-Agent"));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reativar")
    @Operation(summary = "Reverter cancelamento agendado da assinatura")
    public ResponseEntity<Void> reativar(@PathVariable long empresaId,
            @Valid @RequestBody JustificativaRequest request,
            @AuthenticationPrincipal BackofficeIdentity administrador, HttpServletRequest requisicao) {
        service.reativar(empresaId, request.justificativa(), administrador,
                requisicao.getRemoteAddr(), requisicao.getHeader("User-Agent"));
        return ResponseEntity.noContent().build();
    }
}
