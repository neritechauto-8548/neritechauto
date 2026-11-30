package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeRelatoriosResumo;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeRelatoriosService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/backoffice/relatorios")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('relatorios.visualizar')")
@Tag(name = "Backoffice — relatórios")
public class BackofficeRelatoriosController {
    private final BackofficeRelatoriosService service;

    public record ExportacaoRequest(@NotBlank @Pattern(regexp = "(?i)EMPRESAS|ASSINATURAS|RECEITA|CATALOGO") String secao) {}

    @GetMapping("/resumo")
    @Operation(summary = "Consultar relatórios agregados de empresas, assinaturas, receita e catálogo")
    public BackofficeRelatoriosResumo resumo() {
        return service.resumir();
    }

    @PostMapping("/exportacoes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Registrar na auditoria a exportação de um relatório agregado")
    public void registrarExportacao(@Valid @RequestBody ExportacaoRequest request,
                                    @AuthenticationPrincipal BackofficeIdentity administrador) {
        service.registrarExportacao(request.secao(), administrador);
    }
}
