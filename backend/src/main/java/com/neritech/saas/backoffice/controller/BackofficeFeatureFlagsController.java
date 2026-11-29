package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeFeatureFlag;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeFeatureFlagsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/v1/backoffice/administracao/feature-flags")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('administracao.editar')")
@Tag(name = "Backoffice — feature flags")
public class BackofficeFeatureFlagsController {
    private final BackofficeFeatureFlagsService service;

    public record CriarRequest(@NotBlank @Size(min = 3, max = 120) String codigo,
                               @NotBlank @Size(min = 3, max = 120) String nome,
                               @NotBlank @Size(min = 10, max = 500) String descricao) {}
    public record EstadoRequest(int versao, boolean habilitada,
                                @NotBlank @Size(min = 10, max = 1000) String justificativa) {}

    @GetMapping
    @Operation(summary = "Listar feature flags administrativas sem expor segredos")
    public List<BackofficeFeatureFlag> listar(@RequestParam(defaultValue = "") String busca) {
        return service.listar(busca);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Cadastrar uma feature flag com estado inicial desabilitado")
    public BackofficeFeatureFlag criar(@Valid @RequestBody CriarRequest request,
                                       @AuthenticationPrincipal BackofficeIdentity administrador) {
        return service.criar(request.codigo(), request.nome(), request.descricao(), administrador);
    }

    @PutMapping("/{id}/estado")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Alterar o estado de uma feature flag com justificativa e controle de concorrência")
    public void alterarEstado(@PathVariable long id, @Valid @RequestBody EstadoRequest request,
                              @AuthenticationPrincipal BackofficeIdentity administrador) {
        service.alterarEstado(id, request.versao(), request.habilitada(), request.justificativa(), administrador);
    }
}
