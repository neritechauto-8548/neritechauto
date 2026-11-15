package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.ContasPagarRequest;
import com.neritech.saas.financeiro.dto.ContasPagarResponse;
import com.neritech.saas.financeiro.dto.AgruparContasPagarRequest;
import com.neritech.saas.financeiro.dto.GerarParcelasContasPagarRequest;
import com.neritech.saas.financeiro.dto.AtribuirEtiquetaContaPagarRequest;
import com.neritech.saas.financeiro.service.ContasPagarService;
import com.neritech.saas.financeiro.service.ComprovanteContaPagarService;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;

@RestController
@RequestMapping({"/v1/financeiro/contas-pagar", "/api/v1/financeiro/contas-pagar"})
@RequiredArgsConstructor
@Tag(name = "Contas a Pagar", description = "GestÃ£o de contas a pagar")
public class ContasPagarController {

    private final ContasPagarService service;
    private final UsuarioService usuarioService;
    private final ComprovanteContaPagarService comprovanteService;
    private final JdbcTemplate jdbc;

    @GetMapping
    @Operation(summary = "Listar contas a pagar")
    public ResponseEntity<Page<ContasPagarResponse>> findAll(
            @RequestParam(required = false) Long empresaId,
            Pageable pageable) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.findAll(empresa, pageable));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Buscar conta a pagar por ID")
    public ResponseEntity<ContasPagarResponse> findById(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.findById(id, empresa));
    }

    @PostMapping
    @Operation(summary = "Criar conta a pagar")
    public ResponseEntity<ContasPagarResponse> create(
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody ContasPagarRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(empresa, request));
    }

    @PostMapping("/geracao-parcelas")
    public ResponseEntity<java.util.List<ContasPagarResponse>> gerarParcelas(
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody GerarParcelasContasPagarRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.gerarParcelas(empresa, usuarioService.getCurrentUser().getId(), request));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Atualizar conta a pagar")
    public ResponseEntity<ContasPagarResponse> update(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody ContasPagarRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.update(id, empresa, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Excluir conta a pagar")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        service.delete(id, empresa);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/agrupamentos")
    public ResponseEntity<java.util.List<ContasPagarResponse>> agrupar(
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody AgruparContasPagarRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.agrupar(empresa, usuarioService.getCurrentUser().getId(), request));
    }

    @PatchMapping("/{id}/etiqueta")
    public ResponseEntity<ContasPagarResponse> atribuirEtiqueta(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @RequestBody AtribuirEtiquetaContaPagarRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.atribuirEtiqueta(id, empresa, request));
    }

    @GetMapping("/agrupamentos/{grupoId}")
    public ResponseEntity<java.util.List<ContasPagarResponse>> listarGrupo(
            @PathVariable Long grupoId,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.listarGrupo(grupoId, empresa));
    }

    @GetMapping(value = "/{id}/comprovante", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> comprovante(@PathVariable Long id, @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        byte[] pdf = comprovanteService.gerar(empresa, id);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"comprovante-conta-pagar-" + id + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }

    @GetMapping("/etiquetas")
    public ResponseEntity<java.util.List<com.neritech.saas.financeiro.dto.EtiquetaFinanceiraOpcaoResponse>> etiquetas(
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        var etiquetas = jdbc.query("select id, descricao, cor from etiquetas_financeiras where empresa_id = ? order by descricao",
                (rs, linha) -> new com.neritech.saas.financeiro.dto.EtiquetaFinanceiraOpcaoResponse(rs.getLong("id"), rs.getString("descricao"), rs.getString("cor")), empresa);
        return ResponseEntity.ok(etiquetas);
    }
}
