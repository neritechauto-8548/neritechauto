package com.neritech.saas.cliente.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;

import com.neritech.saas.cliente.domain.ContatoCliente;
import com.neritech.saas.cliente.dto.ContatoClienteRequest;
import com.neritech.saas.cliente.dto.ContatoClienteResponse;
import com.neritech.saas.cliente.mapper.ContatoClienteMapper;
import com.neritech.saas.cliente.service.ContatoClienteService;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/v1/clientes/{clienteId}/contatos")
@Tag(name = "Contatos de Cliente", description = "Gerenciamento de contatos dos clientes")
public class ContatoClienteController {

    private final ContatoClienteService service;

    public ContatoClienteController(ContatoClienteService service) {
        this.service = service;
    }

    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','CLIENTE_CRIAR','CLIENTE_EDITAR','perm_cliente_visualizar_clientes','perm_cliente_adicionar_clientes','perm_cliente_editar_clientes')")
    @GetMapping
    @Operation(summary = "Listar contatos do cliente")
    public Page<ContatoClienteResponse> listar(@PathVariable Long clienteId, Pageable pageable) {
        Page<ContatoCliente> page = service.listarPorCliente(clienteId, pageable);
        return page.map(ContatoClienteMapper::toResponse);
    }

    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','CLIENTE_CRIAR','CLIENTE_EDITAR','perm_cliente_visualizar_clientes','perm_cliente_adicionar_clientes','perm_cliente_editar_clientes')")
    @GetMapping("/{id}")
    @Operation(summary = "Buscar contato por ID")
    public ContatoClienteResponse buscar(@PathVariable Long clienteId, @PathVariable Long id) {
        ContatoCliente contato = service.buscarPorId(id);
        if (!contato.getCliente().getId().equals(clienteId)) {
            throw new IllegalArgumentException("Contato nÃ£o pertence ao cliente informado");
        }
        return ContatoClienteMapper.toResponse(contato);
    }

    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('CLIENTE_CRIAR','CLIENTE_EDITAR','perm_cliente_adicionar_clientes','perm_cliente_editar_clientes')")
    @PostMapping
    @Operation(summary = "Criar contato para cliente")
    public ResponseEntity<ContatoClienteResponse> criar(@PathVariable Long clienteId,
            @Valid @RequestBody ContatoClienteRequest request) {
        ContatoCliente criado = service.criar(clienteId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ContatoClienteMapper.toResponse(criado));
    }

    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('CLIENTE_EDITAR','perm_cliente_editar_clientes')")
    @PutMapping("/{id}")
    @Operation(summary = "Atualizar contato do cliente")
    public ContatoClienteResponse atualizar(@PathVariable Long clienteId,
            @PathVariable Long id,
            @Valid @RequestBody ContatoClienteRequest request) {
        // Validar o vínculo ANTES de mutar o contato. A validação posterior
        // permitiria alterar o contato de outro cliente da mesma empresa.
        ContatoCliente existente = service.buscarPorId(id);
        if (existente.getCliente() == null || !existente.getCliente().getId().equals(clienteId)) {
            throw new IllegalArgumentException("Contato não pertence ao cliente informado");
        }
        return ContatoClienteMapper.toResponse(service.atualizar(id, request));
    }

    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('CLIENTE_EDITAR','perm_cliente_editar_clientes')")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remover contato do cliente")
    public void remover(@PathVariable Long clienteId, @PathVariable Long id) {
        ContatoCliente contato = service.buscarPorId(id);
        if (!contato.getCliente().getId().equals(clienteId)) {
            throw new IllegalArgumentException("Contato nÃ£o pertence ao cliente informado");
        }
        service.remover(id);
    }
}
