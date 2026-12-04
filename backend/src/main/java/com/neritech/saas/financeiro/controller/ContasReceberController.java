package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.ContasReceberRequest;
import com.neritech.saas.financeiro.dto.ContasReceberResponse;
import com.neritech.saas.financeiro.service.ContasReceberService;
import com.neritech.saas.financeiro.service.AnexoContaReceberService;
import com.neritech.saas.financeiro.service.ComprovanteContaReceberService;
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
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.MediaType;
import org.springframework.http.HttpHeaders;
import org.springframework.core.io.Resource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import com.neritech.saas.financeiro.dto.DashboardFinanceiroDTO;
import com.neritech.saas.financeiro.dto.RecebimentoTituloDTO;
import com.neritech.saas.financeiro.dto.AnexoTituloDTO;

@RestController
@RequestMapping({"/v1/financeiro/contas-receber", "/api/v1/financeiro/contas-receber"})
@RequiredArgsConstructor
@Tag(name = "Contas a Receber", description = "GestÃ£o de contas a receber")
public class ContasReceberController {

    private final ContasReceberService service;
    private final UsuarioService usuarioService;
    private final AnexoContaReceberService anexoService;
    private final ComprovanteContaReceberService comprovanteService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_contas_receber_visualizar_contas_receber')")
    @Operation(summary = "Listar contas a receber")
    public ResponseEntity<Page<ContasReceberResponse>> findAll(
            @RequestParam(required = false) Long empresaId,
            @RequestParam(required = false) String termo,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate dataInicio,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate dataFim,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long contaBancariaId,
            @RequestParam(required = false) Long centroCustoId,
            @RequestParam(required = false) Long planoContasId,
            @RequestParam(required = false) Long formaPagamentoId,
            Pageable pageable) {
        if (dataInicio != null && dataFim != null && dataInicio.isAfter(dataFim)) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.BAD_REQUEST, "O início do vencimento deve ser anterior ou igual ao fim.");
        }
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.ok(service.findAll(empresa, termo, dataInicio, dataFim, status, contaBancariaId, centroCustoId, planoContasId, formaPagamentoId, pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_contas_receber_visualizar_contas_receber')")
    @Operation(summary = "Buscar conta a receber por ID")
    public ResponseEntity<ContasReceberResponse> findById(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.ok(service.findById(id, empresa));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_contas_receber_adicionar_conta_receber')")
    @Operation(summary = "Criar conta a receber")
    public ResponseEntity<ContasReceberResponse> create(
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody ContasReceberRequest request) {
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(empresa, request));
    }

    @PostMapping("/parcelas")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_contas_receber_adicionar_conta_receber')")
    @Operation(summary = "Criar parcelas de uma conta a receber")
    public ResponseEntity<java.util.List<ContasReceberResponse>> createParcelas(
            @RequestParam(required = false) Long empresaId,
            @RequestBody java.util.List<@Valid ContasReceberRequest> requests) {
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createParcelas(empresa, requests));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_contas_receber_editar_conta_receber')")
    @Operation(summary = "Atualizar conta a receber")
    public ResponseEntity<ContasReceberResponse> update(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody ContasReceberRequest request) {
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.ok(service.update(id, empresa, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_contas_receber_excluir_parcela_conta_receber')")
    @Operation(summary = "Excluir conta a receber")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaDaSessao(empresaId);
        service.delete(id, empresa);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Métricas do Dashboard Financeiro")
    public ResponseEntity<DashboardFinanceiroDTO> getDashboard(
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.getDashboard(empresa));
    }

    @PostMapping("/{id}/recebimentos")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_contas_receber_liquidar_parcela_receber')")
    @Operation(summary = "Registrar recebimento parcial/total")
    public ResponseEntity<ContasReceberResponse> receberTitulo(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @RequestBody ContasReceberRequest request) {
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.ok(service.registrarRecebimento(id, empresa, request));
    }

    @PostMapping("/agrupar")
    public ResponseEntity<java.util.List<ContasReceberResponse>> agrupar(
            @RequestParam(required = false) Long empresaId, @RequestBody java.util.List<Long> ids) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.agrupar(empresa, ids));
    }

    @GetMapping("/{id}/grupo")
    public ResponseEntity<java.util.List<ContasReceberResponse>> listarGrupo(
            @PathVariable Long id, @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.listarGrupo(empresa, id));
    }

    @GetMapping("/{id}/observacoes")
    public ResponseEntity<java.util.List<com.neritech.saas.financeiro.dto.ObservacaoContaReceberResponse>> listarObservacoes(
            @PathVariable Long id, @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.listarObservacoes(empresa, id));
    }

    @PostMapping("/{id}/observacoes")
    public ResponseEntity<com.neritech.saas.financeiro.dto.ObservacaoContaReceberResponse> adicionarObservacao(
            @PathVariable Long id, @RequestParam(required = false) Long empresaId,
            @jakarta.validation.Valid @RequestBody com.neritech.saas.financeiro.dto.ObservacaoContaReceberRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.adicionarObservacao(empresa, id, request.texto()));
    }

    @PostMapping("/{id}/desfazer-quitacao")
    @Operation(summary = "Desfazer quitação (recebimento)")
    public ResponseEntity<ContasReceberResponse> desfazerQuitacao(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.ok(service.desfazerQuitacao(id, empresa));
    }

    @GetMapping(value = "/{id}/comprovante", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> comprovante(@PathVariable Long id, @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        byte[] pdf = comprovanteService.gerar(empresa, id);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"comprovante-conta-receber-" + id + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    @PostMapping("/{id}/renegociar")
    @Operation(summary = "Renegociar um título")
    public ResponseEntity<Void> renegociarTitulo(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @RequestBody Object request) {
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{id}/anexos")
    @Operation(summary = "Upload de anexo")
    public ResponseEntity<AnexoTituloDTO> uploadAnexo(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @RequestParam("file") MultipartFile file) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.status(HttpStatus.CREATED).body(anexoService.armazenar(empresa, id, file));
    }

    @GetMapping("/{id}/anexos/{anexoId}/download")
    @Operation(summary = "Download de anexo")
    public ResponseEntity<Resource> downloadAnexo(
            @PathVariable Long id,
            @PathVariable Long anexoId,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        Resource arquivo = anexoService.obter(empresa, id, anexoId);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + arquivo.getFilename() + "\"")
                .body(arquivo);
    }

    private Long empresaDaSessao(Long empresaIdSolicitada) {
        Long empresaDaSessao = usuarioService.getCurrentUser().getEmpresaId();
        if (empresaIdSolicitada != null && !empresaIdSolicitada.equals(empresaDaSessao)) {
            throw new AccessDeniedException("A empresa solicitada não corresponde à empresa da sessão.");
        }
        return empresaDaSessao;
    }
}
