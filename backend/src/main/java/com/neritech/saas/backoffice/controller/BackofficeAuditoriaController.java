package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeAuditoriaItem;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.service.BackofficeAuditoriaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/backoffice/auditoria")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('auditoria.visualizar')")
@Tag(name = "Backoffice — auditoria administrativa")
public class BackofficeAuditoriaController {
    private final BackofficeAuditoriaService service;

    @GetMapping
    @Operation(summary = "Consultar eventos e alterações registrados pelo Backoffice")
    public BackofficePageResponse<BackofficeAuditoriaItem> listar(
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho,
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(required = false) String recurso,
            @RequestParam(required = false) String resultado) {
        return service.listar(pagina, tamanho, busca, recurso, resultado);
    }
}
