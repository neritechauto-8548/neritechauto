package com.neritech.saas.comunicacao.controller;

import com.neritech.saas.comunicacao.dto.TemplateEmailCrmRequest;
import com.neritech.saas.comunicacao.dto.TemplateEmailCrmResponse;
import com.neritech.saas.comunicacao.service.TemplateEmailCrmService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/comunicacao/templates/crm")
@RequiredArgsConstructor
public class TemplateEmailCrmController {
    private final TemplateEmailCrmService service;

    @GetMapping
    public Page<TemplateEmailCrmResponse> listar(Pageable pageable) { return service.listar(pageable); }

    @GetMapping("/{id}")
    public TemplateEmailCrmResponse buscar(@PathVariable long id) { return service.buscar(id); }

    @PostMapping
    public ResponseEntity<TemplateEmailCrmResponse> criar(@RequestBody @Valid TemplateEmailCrmRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criar(request));
    }

    @PutMapping("/{id}")
    public TemplateEmailCrmResponse atualizar(@PathVariable long id, @RequestBody @Valid TemplateEmailCrmRequest request) {
        return service.atualizar(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> inativar(@PathVariable long id) {
        service.inativar(id);
        return ResponseEntity.noContent().build();
    }
}
