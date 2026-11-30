package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficePerfilAcesso;
import com.neritech.saas.backoffice.service.BackofficePerfisService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/backoffice/usuarios/perfis")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('usuarios.visualizar')")
@Tag(name = "Backoffice — perfis e permissões")
public class BackofficePerfisController {
    private final BackofficePerfisService service;

    @GetMapping
    @Operation(summary = "Consultar os perfis administrativos e suas permissões")
    public List<BackofficePerfilAcesso> listar() {
        return service.listar();
    }
}
