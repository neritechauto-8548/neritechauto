package com.neritech.saas.produtoServico.controller;

import com.neritech.saas.produtoServico.dto.KitProdutoServicoRequest;
import com.neritech.saas.produtoServico.dto.KitProdutoServicoResponse;
import com.neritech.saas.produtoServico.service.KitProdutoServicoService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/kits")
public class KitProdutoServicoController {
    private final KitProdutoServicoService service;
    public KitProdutoServicoController(KitProdutoServicoService service) { this.service = service; }
    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_LISTAR_PROD')")
    public Page<KitProdutoServicoResponse> listar(@RequestParam Long empresaId, @RequestParam(required = false) String busca, Pageable pageable) {
        return service.listar(empresaId, busca, pageable);
    }
    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_LISTAR_PROD')")
    public KitProdutoServicoResponse buscar(@PathVariable Long id) { return service.buscar(id); }
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_INC_PROD')")
    public KitProdutoServicoResponse criar(@Valid @RequestBody KitProdutoServicoRequest request) { return service.criar(request); }
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_EDIT_PROD')")
    public KitProdutoServicoResponse atualizar(@PathVariable Long id, @Valid @RequestBody KitProdutoServicoRequest request) { return service.atualizar(id, request); }
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('PS_EXC_PROD')")
    public void excluir(@PathVariable Long id) { service.excluir(id); }
}
