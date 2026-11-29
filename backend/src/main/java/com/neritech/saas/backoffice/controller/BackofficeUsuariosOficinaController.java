package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.dto.BackofficeUsuarioOficina;
import com.neritech.saas.backoffice.service.BackofficeUsuariosOficinaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/backoffice/usuarios/oficinas")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('usuarios.visualizar')")
@Tag(name = "Backoffice — usuários das oficinas")
public class BackofficeUsuariosOficinaController {
    private final BackofficeUsuariosOficinaService service;

    @GetMapping
    @Operation(summary = "Listar identidades de acesso das oficinas sem expor credenciais ou dados de clientes")
    public BackofficePageResponse<BackofficeUsuarioOficina> listar(
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho,
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(required = false) String situacao) {
        return service.listar(pagina, tamanho, busca, situacao);
    }
}
