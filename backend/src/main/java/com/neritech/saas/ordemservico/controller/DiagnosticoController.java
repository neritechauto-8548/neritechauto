package com.neritech.saas.ordemservico.controller;

import com.neritech.saas.ordemservico.dto.DiagnosticoRequest;
import com.neritech.saas.ordemservico.dto.DiagnosticoResponse;
import com.neritech.saas.ordemservico.service.DiagnosticoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/v1/diagnosticos")
@Tag(name = "Diagnosticos", description = "Gerenciamento de diagnosticos de veiculos")
public class DiagnosticoController {
    private final DiagnosticoService service;

    public DiagnosticoController(DiagnosticoService service) { this.service = service; }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_diagnostico_visualizar_diagnostico')")
    @Operation(summary = "Listar diagnosticos da empresa autenticada")
    public ResponseEntity<Page<DiagnosticoResponse>> listar(Pageable pageable) {
        return ResponseEntity.ok(service.listar(pageable));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_diagnostico_criar_diagnostico')")
    @Operation(summary = "Criar diagnostico")
    public ResponseEntity<DiagnosticoResponse> create(@Valid @RequestBody DiagnosticoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_diagnostico_visualizar_diagnostico')")
    @Operation(summary = "Consultar diagnostico")
    public ResponseEntity<DiagnosticoResponse> findById(@PathVariable Long id) {
        return ResponseEntity.ok(service.findById(id));
    }

    @GetMapping("/ordem-servico/{ordemServicoId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_diagnostico_visualizar_diagnostico')")
    @Operation(summary = "Listar diagnosticos de uma ordem de servico")
    public ResponseEntity<List<DiagnosticoResponse>> findByOrdemServicoId(@PathVariable Long ordemServicoId) {
        return ResponseEntity.ok(service.findByOrdemServicoId(ordemServicoId));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_diagnostico_editar_diagnostico')")
    @Operation(summary = "Atualizar diagnostico")
    public ResponseEntity<DiagnosticoResponse> update(@PathVariable Long id, @Valid @RequestBody DiagnosticoRequest request) {
        return ResponseEntity.ok(service.update(id, request));
    }

    @PutMapping("/{id}/portal-publicacao")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_diagnostico_editar_diagnostico')")
    @Operation(summary = "Publicar ou retirar o diagnóstico do Portal do Cliente")
    public ResponseEntity<DiagnosticoResponse> atualizarPublicacaoPortal(@PathVariable Long id,
            @Valid @RequestBody DiagnosticoPortalPublicacaoRequest request) {
        return ResponseEntity.ok(service.atualizarPublicacaoPortal(id, request.publicado()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_diagnostico_excluir_diagnostico')")
    @Operation(summary = "Excluir diagnostico")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
