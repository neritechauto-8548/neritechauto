package com.neritech.saas.produtoServico.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.neritech.saas.produtoServico.service.ProdutoFotoStorageService;

import com.neritech.saas.produtoServico.dto.ProdutoRequest;
import com.neritech.saas.produtoServico.dto.ProdutoResponse;
import com.neritech.saas.produtoServico.service.ProdutoService;

@RestController
@RequestMapping("/v1/produtos")
@Tag(name = "Produtos", description = "Gerenciamento de produtos")
public class ProdutoController {

    private final ProdutoService service;
    private final ProdutoFotoStorageService fotoStorageService;

    public ProdutoController(ProdutoService service, ProdutoFotoStorageService fotoStorageService) {
        this.service = service;
        this.fotoStorageService = fotoStorageService;
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_INC_PROD') or hasAuthority('perm_insumos_adicionar_insumos') or hasAuthority('perm_insumos_cadastro_insumos')")
    @Operation(summary = "Criar novo produto")
    public ResponseEntity<ProdutoResponse> create(@Valid @RequestBody ProdutoRequest request) {
        ProdutoResponse response = service.create(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_LISTAR_PROD') or hasAuthority('perm_insumos_visualizar_insumos')")
    @Operation(summary = "Buscar produto por ID")
    public ResponseEntity<ProdutoResponse> findById(@PathVariable Long id) {
        return ResponseEntity.ok(service.findById(id));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_LISTAR_PROD') or hasAuthority('perm_insumos_visualizar_insumos')")
    @Operation(summary = "Listar produtos por empresa (paginado)")
    public ResponseEntity<Page<ProdutoResponse>> findAll(
            @RequestParam Long empresaId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String descricao,
            @RequestParam(required = false) String observacoes,
            @RequestParam(required = false) String codigoBarras,
            @RequestParam(required = false) String codigoInterno,
            @RequestParam(required = false) String codigoFabricante,
            @RequestParam(required = false) String codigoEmpresa,
            @RequestParam(required = false) String fabricante,
            @RequestParam(required = false) String grupo,
            @RequestParam(required = false) String localizacao,
            @RequestParam(required = false) Boolean ativo,
            @RequestParam(required = false) Boolean comEstoque,
            @RequestParam(required = false) Boolean somenteSubstitutas,
            @RequestParam(defaultValue = "PECA") String tipoProduto,
            Pageable pageable) {
        boolean possuiFiltroEstruturado = descricao != null || observacoes != null || codigoBarras != null || codigoInterno != null
                || codigoFabricante != null || codigoEmpresa != null || fabricante != null || grupo != null || localizacao != null
                || ativo != null || Boolean.TRUE.equals(comEstoque) || Boolean.TRUE.equals(somenteSubstitutas);
        if (possuiFiltroEstruturado) {
            return ResponseEntity.ok(service.filtrar(empresaId, search, descricao, observacoes, codigoBarras, codigoInterno,
                    codigoFabricante, codigoEmpresa, fabricante, grupo, localizacao, ativo, comEstoque, somenteSubstitutas, tipoProduto, pageable));
        }
        if (search != null && !search.isBlank()) {
            return ResponseEntity.ok(service.search(empresaId, search, tipoProduto, pageable));
        }
        return ResponseEntity.ok(service.findAll(empresaId, tipoProduto, pageable));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_EDIT_PROD') or hasAuthority('perm_insumos_editar_insumos')")
    @Operation(summary = "Atualizar produto")
    public ResponseEntity<ProdutoResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody ProdutoRequest request) {
        return ResponseEntity.ok(service.update(id, request));
    }

    @PostMapping("/{id}/duplicar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_INC_PROD') or hasAuthority('perm_insumos_adicionar_insumos')")
    @Operation(summary = "Duplicar produto")
    public ResponseEntity<ProdutoResponse> duplicar(@PathVariable Long id, @RequestBody(required = false) @Valid com.neritech.saas.produtoServico.dto.ReplicacaoProdutoRequest request) {
        ProdutoResponse response = request == null ? service.duplicar(id) : service.duplicar(id, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_EXC_PROD') or hasAuthority('perm_insumos_excluir_insumos')")
    @Operation(summary = "Excluir produto")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    @PostMapping("/{id}/foto")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_EDIT_PROD')")
    @Operation(summary = "Upload da foto", description = "Realiza o upload da foto do produto")
    public ResponseEntity<ProdutoResponse> uploadFoto(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        ProdutoResponse anterior = service.findById(id); // Check tenant BEFORE writing any bytes.
        String path = fotoStorageService.store(id, file);
        ProdutoResponse saved;
        try {
            saved = service.updateFotoPath(id, path);
        } catch (RuntimeException erro) {
            fotoStorageService.delete(path);
            throw erro;
        }
        if (!path.equals(anterior.fotoPrincipalUrl())) fotoStorageService.delete(anterior.fotoPrincipalUrl());
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{id}/foto")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_EDIT_PROD')")
    @Operation(summary = "Remover foto do produto", description = "Remove a imagem atual do produto")
    public ResponseEntity<Void> removerFoto(@PathVariable Long id) {
        String path = service.findById(id).fotoPrincipalUrl();
        service.updateFotoPath(id, null);
        fotoStorageService.delete(path);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/foto")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_LISTAR_PROD')")
    @Operation(summary = "Obter foto do produto", description = "Retorna a imagem do produto")
    public ResponseEntity<org.springframework.core.io.Resource> getFoto(@PathVariable Long id) {
        ProdutoResponse p = service.findById(id);
        if (p.fotoPrincipalUrl() == null || p.fotoPrincipalUrl().isBlank()) {
            return ResponseEntity.notFound().build();
        }
        org.springframework.core.io.Resource r = fotoStorageService.load(p.fotoPrincipalUrl());
        String contentType = "image/png";
        if (p.fotoPrincipalUrl().toLowerCase().endsWith(".jpg") || p.fotoPrincipalUrl().toLowerCase().endsWith(".jpeg")) {
            contentType = "image/jpeg";
        } else if (p.fotoPrincipalUrl().toLowerCase().endsWith(".gif")) {
            contentType = "image/gif";
        } else if (p.fotoPrincipalUrl().toLowerCase().endsWith(".svg")) {
            contentType = "image/svg+xml";
        } else if (p.fotoPrincipalUrl().toLowerCase().endsWith(".webp")) {
            contentType = "image/webp";
        }
        return ResponseEntity.ok()
                .contentType(org.springframework.http.MediaType.parseMediaType(contentType))
                .body(r);
    }
}
