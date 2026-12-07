package com.neritech.saas.ordemservico.controller;

import com.neritech.saas.ordemservico.dto.*;
import com.neritech.saas.ordemservico.service.PropostaOrcamentoService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/v1/propostas-orcamento")
public class PropostaOrcamentoController {
    private final PropostaOrcamentoService service;
    public PropostaOrcamentoController(PropostaOrcamentoService service) { this.service = service; }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_orcamento')")
    public Page<PropostaOrcamentoResponse> listar(Pageable pageable, @RequestParam(required = false) String search, @RequestParam(required = false) String status) { return service.listar(pageable, search, status); }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_orcamento')")
    public PropostaOrcamentoResponse obter(@PathVariable Long id) { return service.obter(id); }

    @GetMapping(value = "/{id}/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_orcamento')")
    public ResponseEntity<byte[]> pdf(@PathVariable Long id) {
        byte[] arquivo = service.gerarPdf(id);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=proposta-orcamento-" + id + ".pdf")
                .contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    @PatchMapping("/{id}/diagnostico")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_adicionar_orcamento')")
    public PropostaOrcamentoResponse atualizarProblema(@PathVariable Long id, @Valid @RequestBody DiagnosticoRequest request) {
        return service.atualizarProblema(id, request.problemaRelatado());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_adicionar_orcamento')")
    public ResponseEntity<PropostaOrcamentoResponse> criar(@Valid @RequestBody PropostaOrcamentoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criar(request));
    }

    @PostMapping("/{id}/itens")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_adicionar_orcamento')")
    public ResponseEntity<PropostaOrcamentoResponse> adicionarItem(@PathVariable Long id, @Valid @RequestBody ItemPropostaRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.adicionarItem(id, request));
    }

    @PatchMapping("/{id}/itens/{itemId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_adicionar_orcamento')")
    public PropostaOrcamentoResponse atualizarItem(@PathVariable Long id, @PathVariable Long itemId,
            @Valid @RequestBody AtualizarItemPropostaRequest request) {
        return service.atualizarItem(id, itemId, request);
    }

    @DeleteMapping("/{id}/itens/{itemId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_adicionar_orcamento')")
    public PropostaOrcamentoResponse excluirItem(@PathVariable Long id, @PathVariable Long itemId) {
        return service.excluirItem(id, itemId);
    }

    @PostMapping("/{id}/enviar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_adicionar_orcamento')")
    public ResponseEntity<EnviarPropostaResponse> enviar(@PathVariable Long id) {
        return ResponseEntity.ok(new EnviarPropostaResponse(service.enviar(id)));
    }

    @PostMapping("/{id}/revisar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_adicionar_orcamento')")
    public PropostaOrcamentoResponse revisar(@PathVariable Long id) {
        return service.iniciarRevisao(id);
    }

    @PostMapping("/{id}/finalizar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_adicionar_orcamento')")
    public PropostaOrcamentoResponse finalizar(@PathVariable Long id, @Valid @RequestBody FinalizarPropostaOrcamentoRequest request) {
        return service.finalizar(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_orcamento_permitir_gerenciar_orcamentos')")
    public ResponseEntity<Void> excluir(@PathVariable Long id) { service.excluir(id); return ResponseEntity.noContent().build(); }

    @GetMapping("/publico/{token}")
    public PropostaOrcamentoResponse publico(@PathVariable String token) { return service.publico(token); }

    @PostMapping("/publico/{token}/resposta")
    public PropostaOrcamentoResponse responder(@PathVariable String token, @Valid @RequestBody RespostaPropostaRequest request,
            HttpServletRequest servletRequest) {
        return service.responder(token, request, servletRequest.getRemoteAddr());
    }

    public record EnviarPropostaResponse(String token) {}
    public record DiagnosticoRequest(@Size(max = 4000) String problemaRelatado) {}
}
