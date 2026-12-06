package com.neritech.saas.ordemservico.controller;

import com.neritech.saas.ordemservico.service.InspecaoVeiculoService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/v1/checklists/inspecoes")
public class InspecaoVeiculoController {
    private static final String VISUALIZAR = "hasRole('ADMIN') or hasAuthority('perm_lista_verificacao_expressa_visualizar_veiculos')";
    private static final String EDITAR = "hasRole('ADMIN') or hasAuthority('perm_lista_verificacao_expressa_criar_veiculos')";

    private final InspecaoVeiculoService service;

    public InspecaoVeiculoController(InspecaoVeiculoService service) { this.service = service; }

    @GetMapping("/veiculos")
    @PreAuthorize(VISUALIZAR)
    public List<InspecaoVeiculoService.VeiculoOpcao> veiculos(@RequestParam(defaultValue = "") String busca) { return service.veiculos(busca); }

    @GetMapping
    @PreAuthorize(VISUALIZAR)
    public InspecaoVeiculoService.Pagina<InspecaoVeiculoService.InspecaoResumo> listar(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String busca,
            @RequestParam(required = false) String tipoVeiculo,
            @RequestParam(required = false) String origem,
            @RequestParam(required = false) String prioridade,
            @RequestParam(defaultValue = "false") boolean somenteComEvidencia,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.listar(status, busca, tipoVeiculo, origem, prioridade, somenteComEvidencia, page, size);
    }

    @GetMapping("/{id}")
    @PreAuthorize(VISUALIZAR)
    public InspecaoVeiculoService.InspecaoDetalhe obter(@PathVariable Long id) { return service.obter(id); }

    @PostMapping
    @PreAuthorize(EDITAR)
    public ResponseEntity<InspecaoVeiculoService.InspecaoDetalhe> criar(@Valid @RequestBody InspecaoVeiculoService.CriarInspecaoRequest request) {
        return ResponseEntity.status(201).body(service.criar(request));
    }

    @PutMapping("/{id}/itens/{itemId}")
    @PreAuthorize(EDITAR)
    public InspecaoVeiculoService.InspecaoItem atualizarItem(@PathVariable Long id, @PathVariable Long itemId,
                                                              @Valid @RequestBody InspecaoVeiculoService.AtualizarItemRequest request) {
        return service.atualizarItem(id, itemId, request);
    }

    @PostMapping("/{id}/itens")
    @PreAuthorize(EDITAR)
    public ResponseEntity<InspecaoVeiculoService.InspecaoItem> adicionarItem(@PathVariable Long id,
            @Valid @RequestBody InspecaoVeiculoService.NovoItemRequest request) {
        return ResponseEntity.status(201).body(service.adicionarItem(id, request));
    }

    @DeleteMapping("/{id}/itens/{itemId}")
    @PreAuthorize(EDITAR)
    public ResponseEntity<Void> removerItem(@PathVariable Long id, @PathVariable Long itemId) {
        service.removerItem(id, itemId); return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/{id}/itens/{itemId}/evidencias", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(EDITAR)
    public ResponseEntity<InspecaoVeiculoService.Evidencia> adicionarEvidencia(@PathVariable Long id, @PathVariable Long itemId,
            @RequestPart("arquivo") MultipartFile arquivo) throws java.io.IOException {
        return ResponseEntity.status(201).body(service.adicionarEvidencia(id, itemId, arquivo));
    }

    @GetMapping("/evidencias/{evidenciaId}")
    @PreAuthorize(VISUALIZAR)
    public ResponseEntity<ByteArrayResource> evidencia(@PathVariable Long evidenciaId) {
        byte[] bytes = service.conteudoEvidencia(evidenciaId);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_OCTET_STREAM).contentLength(bytes.length).body(new ByteArrayResource(bytes));
    }

    @PostMapping("/{id}/compartilhar")
    @PreAuthorize(EDITAR)
    public InspecaoVeiculoService.Compartilhamento compartilhar(@PathVariable Long id) { return service.compartilhar(id); }

    @PostMapping("/{id}/fechar")
    @PreAuthorize(EDITAR)
    public InspecaoVeiculoService.Fechamento fechar(@PathVariable Long id, @RequestBody(required = false) InspecaoVeiculoService.FecharInspecaoRequest request) {
        return service.fechar(id, request);
    }

    @GetMapping("/publico/{token}")
    public InspecaoVeiculoService.PublicoInspecao publico(@PathVariable String token) { return service.publico(token); }

    @PostMapping("/publico/{token}/resposta")
    public ResponseEntity<Void> responder(@PathVariable String token, @RequestBody @Valid InspecaoVeiculoService.RespostaPublicaRequest request,
                                          HttpServletRequest servletRequest) {
        service.responder(token, request, servletRequest.getRemoteAddr()); return ResponseEntity.noContent().build();
    }
}
