package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeEventoStripeFalha;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeEventosStripeService;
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
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/v1/backoffice/assinaturas/eventos-falhos")
@RequiredArgsConstructor
@Tag(name = "Backoffice — eventos Stripe")
public class BackofficeEventosStripeController {
    private final BackofficeEventosStripeService service;

    public record ReprocessarRequest(@NotBlank @Size(min = 10, max = 1000) String justificativa,
                                     @NotBlank @Size(max = 128) String senhaAtual,
                                     @Pattern(regexp = "[0-9]{6}") String codigoMfa) {}

    @GetMapping
    @PreAuthorize("hasAuthority('assinaturas.visualizar')")
    @Operation(summary = "Listar eventos Stripe em falha sem expor payloads do provedor")
    public List<BackofficeEventoStripeFalha> listar(@RequestParam(defaultValue = "50") int limite) {
        return service.listar(limite);
    }

    @PostMapping("/{eventId}/reprocessamento")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('assinaturas.editar')")
    @Operation(summary = "Reprocessar evento Stripe com justificativa, senha e MFA recentes")
    public void reprocessar(@PathVariable String eventId, @Valid @RequestBody ReprocessarRequest request,
                            @AuthenticationPrincipal BackofficeIdentity administrador) {
        service.reprocessar(eventId, request.justificativa(), request.senhaAtual(), request.codigoMfa(), administrador);
    }
}
