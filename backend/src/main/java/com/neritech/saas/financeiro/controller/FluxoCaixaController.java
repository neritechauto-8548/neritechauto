package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.FluxoCaixaRequest;
import com.neritech.saas.financeiro.dto.FluxoCaixaResponse;
import com.neritech.saas.financeiro.dto.EstornoFluxoCaixaRequest;
import com.neritech.saas.financeiro.dto.ReciboEmBrancoRequest;
import com.neritech.saas.financeiro.service.ReciboMovimentacaoService;
import com.neritech.saas.financeiro.service.FluxoCaixaService;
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

@RestController
@RequestMapping({"/v1/financeiro/fluxo-caixa", "/api/v1/financeiro/fluxo-caixa"})
@RequiredArgsConstructor
@Tag(name = "Fluxo de Caixa", description = "GestÃ£o de fluxo de caixa")
public class FluxoCaixaController {

    private final FluxoCaixaService service;
    private final UsuarioService usuarioService;
    private final ReciboMovimentacaoService recibos;

    @GetMapping
    @Operation(summary = "Listar lançamentos de fluxo de caixa")
    public ResponseEntity<Page<FluxoCaixaResponse>> findAll(
            @RequestParam(required = false) Long empresaId,
            @RequestParam(required = false) Long contaBancariaId,
            @RequestParam(required = false) Long centroCustoId,
            @RequestParam(required = false) java.time.LocalDate dataInicio,
            @RequestParam(required = false) java.time.LocalDate dataFim,
            @RequestParam(required = false, defaultValue = "false") Boolean includeClosed,
            @RequestParam(required = false) String termo,
            @RequestParam(required = false) com.neritech.saas.financeiro.domain.enums.TipoMovimentacao tipoMovimentacao,
            Pageable pageable) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.findAll(empresa, contaBancariaId, centroCustoId, dataInicio, dataFim, includeClosed, termo, tipoMovimentacao, pageable));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Buscar lanÃ§amento por ID")
    public ResponseEntity<FluxoCaixaResponse> findById(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.findById(id, empresa));
    }

    @PostMapping
    @Operation(summary = "Criar lanÃ§amento")
    public ResponseEntity<FluxoCaixaResponse> create(
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody FluxoCaixaRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        var usuario = usuarioService.getCurrentUser();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(empresa, usuario.getId(), request));
    }

    @PostMapping("/{id}/estorno")
    @Operation(summary = "Estornar lançamento bancário")
    public ResponseEntity<FluxoCaixaResponse> estornar(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody EstornoFluxoCaixaRequest request) {
        var usuario = usuarioService.getCurrentUser();
        Long empresa = empresaId != null ? empresaId : usuario.getEmpresaId();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.estornar(id, empresa, usuario.getId(), request));
    }

    @GetMapping(value = "/{id}/recibo-oficina", produces = org.springframework.http.MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> reciboOficina(@PathVariable Long id) {
        Long empresa = usuarioService.getCurrentUser().getEmpresaId();
        return pdf("recibo-oficina-" + id + ".pdf", recibos.reciboOficina(empresa, id));
    }

    @GetMapping(value = "/{id}/recibo-duas-vias", produces = org.springframework.http.MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> reciboDuasVias(@PathVariable Long id,
            @RequestParam Long funcionarioId,
            @RequestParam(defaultValue = "false") boolean exibirCpfFuncionario,
            @RequestParam(defaultValue = "false") boolean usarNomeEmpresa) {
        Long empresa = usuarioService.getCurrentUser().getEmpresaId();
        return pdf("recibo-duas-vias-" + id + ".pdf", recibos.reciboDuasVias(empresa, id, funcionarioId, exibirCpfFuncionario, usarNomeEmpresa));
    }

    @PostMapping(value = "/recibo-em-branco", produces = org.springframework.http.MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> reciboEmBranco(@Valid @RequestBody ReciboEmBrancoRequest request) {
        Long empresa = usuarioService.getCurrentUser().getEmpresaId();
        return pdf("recibo-em-branco.pdf", recibos.reciboEmBranco(empresa, request));
    }

    private ResponseEntity<byte[]> pdf(String filename, byte[] content) {
        return ResponseEntity.ok().header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                "inline; filename=\"" + filename + "\"").contentType(org.springframework.http.MediaType.APPLICATION_PDF).body(content);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Atualizar lanÃ§amento")
    public ResponseEntity<FluxoCaixaResponse> update(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody FluxoCaixaRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        return ResponseEntity.ok(service.update(id, empresa, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Excluir lanÃ§amento")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        service.delete(id, empresa);
        return ResponseEntity.noContent().build();
    }
}
