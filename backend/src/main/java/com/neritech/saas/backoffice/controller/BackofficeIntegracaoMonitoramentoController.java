package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeIntegracaoItem;
import com.neritech.saas.backoffice.dto.BackofficeMonitoramentoResumo;
import com.neritech.saas.backoffice.service.BackofficeIntegracaoMonitoramentoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/backoffice")
@RequiredArgsConstructor
@Tag(name = "Backoffice — integrações e monitoramento")
public class BackofficeIntegracaoMonitoramentoController {
    private final BackofficeIntegracaoMonitoramentoService service;

    @GetMapping("/integracoes") @PreAuthorize("hasAuthority('integracoes.visualizar')")
    @Operation(summary="Consultar configuração e situação das integrações sem revelar credenciais")
    public List<BackofficeIntegracaoItem> integracoes() { return service.listarIntegracoes(); }

    @GetMapping("/monitoramento") @PreAuthorize("hasAuthority('monitoramento.visualizar')")
    @Operation(summary="Consultar health check e filas operacionais")
    public BackofficeMonitoramentoResumo monitoramento() { return service.monitorar(); }
}
