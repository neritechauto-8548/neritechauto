package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeAdministradorResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.service.BackofficeAdministradorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/backoffice/usuarios/administradores")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('usuarios.visualizar')")
@Tag(name = "Backoffice — administradores e sessões")
public class BackofficeAdministradoresController {
    private final BackofficeAdministradorService service;

    @GetMapping
    @Operation(summary = "Consultar administradores e estado das sessões administrativas")
    public BackofficePageResponse<BackofficeAdministradorResumo> listar(
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho,
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(required = false) String situacao) {
        return service.listar(pagina, tamanho, busca, situacao);
    }
}
