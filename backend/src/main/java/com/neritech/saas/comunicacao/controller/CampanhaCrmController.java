package com.neritech.saas.comunicacao.controller;

import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import com.neritech.saas.comunicacao.dto.CampanhaCrmRequest;
import com.neritech.saas.comunicacao.dto.CampanhaCrmResponse;
import com.neritech.saas.comunicacao.service.CampanhaCrmService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/comunicacao/campanhas/crm")
@RequiredArgsConstructor
public class CampanhaCrmController {
    private final CampanhaCrmService service;

    @GetMapping
    public Page<CampanhaCrmResponse> listar(
            @RequestParam(required = false) PublicoCrmTemplate publico,
            @RequestParam(required = false) Long templateEmailId,
            @PageableDefault(size = 20, sort = "dataCadastro", direction = org.springframework.data.domain.Sort.Direction.DESC) Pageable pageable) {
        return service.listar(publico, templateEmailId, pageable);
    }

    @GetMapping("/destinatarios")
    public long contarDestinatarios(@RequestParam PublicoCrmTemplate publico) {
        return service.contarDestinatarios(publico);
    }

    @GetMapping("/{id}")
    public CampanhaCrmResponse buscar(@PathVariable long id) { return service.buscar(id); }

    @PostMapping
    public ResponseEntity<CampanhaCrmResponse> criar(@RequestBody @Valid CampanhaCrmRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criar(request));
    }

    @PutMapping("/{id}")
    public CampanhaCrmResponse atualizar(@PathVariable long id, @RequestBody @Valid CampanhaCrmRequest request) {
        return service.atualizar(id, request);
    }

    @PostMapping("/{id}/publicar")
    public CampanhaCrmResponse publicar(@PathVariable long id) { return service.publicar(id); }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable long id) {
        service.excluir(id);
        return ResponseEntity.noContent().build();
    }
}
