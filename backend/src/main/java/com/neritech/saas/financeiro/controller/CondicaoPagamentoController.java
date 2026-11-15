package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.CondicaoPagamentoRequest;
import com.neritech.saas.financeiro.dto.CondicaoPagamentoResponse;
import com.neritech.saas.financeiro.service.CondicaoPagamentoService;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;

@RestController
@RequestMapping("/v1/financeiro/condicoes-pagamento")
@RequiredArgsConstructor
@Tag(name = "CondiÃ§Ãµes de Pagamento", description = "GestÃ£o de condiÃ§Ãµes de pagamento")
public class CondicaoPagamentoController {

    private final CondicaoPagamentoService service;
    private final UsuarioService usuarioService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_pagamento_visualizar_condicoes_pagamento')")
    @Operation(summary = "Listar condiÃ§Ãµes de pagamento")
    public ResponseEntity<Page<CondicaoPagamentoResponse>> findAll(Pageable pageable) {
        return ResponseEntity.ok(service.findAll(empresaId(), pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_pagamento_visualizar_condicoes_pagamento')")
    @Operation(summary = "Buscar condiÃ§Ã£o de pagamento por ID")
    public ResponseEntity<CondicaoPagamentoResponse> findById(
            @PathVariable Long id) {
        return ResponseEntity.ok(service.findById(id, empresaId()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_pagamento_adicionar_condicoes_pagamento','perm_pagamento_cadastro_condicoes_pagamento')")
    @Operation(summary = "Criar condiÃ§Ã£o de pagamento")
    public ResponseEntity<CondicaoPagamentoResponse> create(
            @Valid @RequestBody CondicaoPagamentoRequest request) {
        var usuario = usuarioService.getCurrentUser();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(usuario.getEmpresaId(), usuario.getId(), request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_pagamento_editar_condicoes_pagamento')")
    @Operation(summary = "Atualizar condiÃ§Ã£o de pagamento")
    public ResponseEntity<CondicaoPagamentoResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody CondicaoPagamentoRequest request) {
        return ResponseEntity.ok(service.update(id, empresaId(), request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_pagamento_excluir_condicoes_pagamento')")
    @Operation(summary = "Excluir condiÃ§Ã£o de pagamento")
    public ResponseEntity<Void> delete(
            @PathVariable Long id) {
        service.delete(id, empresaId());
        return ResponseEntity.noContent().build();
    }

    private Long empresaId() { return usuarioService.getCurrentUser().getEmpresaId(); }
}
