package com.neritech.saas.empresa.controller;

import com.neritech.saas.empresa.service.AssinaturaAdministracaoService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/v1/admin/assinaturas")
@PreAuthorize("hasAuthority('ADMIN_PLATAFORMA')")
@RequiredArgsConstructor
public class AssinaturaAdministracaoController {
    private final AssinaturaAdministracaoService service;

    public record JustificativaRequest(@NotBlank @Size(min = 10, max = 1000) String justificativa) {}
    public record IsencaoRequest(boolean isenta, @NotBlank @Size(min = 10, max = 1000) String justificativa) {}

    @GetMapping("/empresas")
    public List<Map<String,Object>> empresas(@RequestParam(defaultValue = "100") int limite) {
        return service.listarEmpresas(limite);
    }

    @GetMapping("/indicadores")
    public Map<String,Object> indicadores() { return service.indicadores(); }

    @GetMapping("/eventos/falhas")
    public List<Map<String,Object>> falhas(@RequestParam(defaultValue = "50") int limite) {
        return service.falhasStripe(limite);
    }

    @PostMapping("/eventos/{eventId}/reprocessar")
    public ResponseEntity<Void> reprocessar(@PathVariable String eventId) {
        service.reprocessarEvento(eventId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/empresas/{empresaId}/trial-excecao")
    public ResponseEntity<Void> excecao(@PathVariable Long empresaId,
            @RequestBody JustificativaRequest request, Authentication actor) {
        service.concederExcecaoTrial(empresaId, request.justificativa(), actor);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/empresas/{empresaId}/suspender")
    public ResponseEntity<Void> suspender(@PathVariable Long empresaId,
            @RequestBody JustificativaRequest request, Authentication actor) {
        service.suspender(empresaId, request.justificativa(), actor);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/empresas/{empresaId}/reativar")
    public ResponseEntity<Void> reativar(@PathVariable Long empresaId,
            @RequestBody JustificativaRequest request, Authentication actor) {
        service.reativar(empresaId, request.justificativa(), actor);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/empresas/{empresaId}/isencao")
    public ResponseEntity<Void> isencao(@PathVariable Long empresaId,
            @RequestBody IsencaoRequest request, Authentication actor) {
        service.configurarIsencao(empresaId, request.isenta(), request.justificativa(), actor);
        return ResponseEntity.noContent().build();
    }
}
