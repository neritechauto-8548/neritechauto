package com.neritech.saas.empresa.controller;

import com.neritech.saas.empresa.service.ItensConfiguracaoService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/v1/itens-configuracao")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_CONFIG_SISTEMA') or hasAuthority('ADM_EMPRESA')")
public class ItensConfiguracaoController {
    private final ItensConfiguracaoService servico;
    public ItensConfiguracaoController(ItensConfiguracaoService servico) { this.servico = servico; }
    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_CONFIG_SISTEMA','ADM_EMPRESA') or (#grupo == 'CLIENTE_CATEGORIA' and hasAuthority('perm_categoria_cliente_visualizar_categoria_cliente'))")
    public List<ItensConfiguracaoService.Item> listar(@RequestParam String grupo, @RequestParam(required = false) String busca) { return servico.listar(grupo, busca); }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_CONFIG_SISTEMA','ADM_EMPRESA') or (#alteracao.grupo() == 'CLIENTE_CATEGORIA' and hasAuthority('perm_categoria_cliente_adicionar_categoria_cliente'))")
    @ResponseStatus(HttpStatus.CREATED)
    public ItensConfiguracaoService.Item criar(@RequestBody ItensConfiguracaoService.Alteracao alteracao) { return servico.criar(alteracao); }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_CONFIG_SISTEMA','ADM_EMPRESA') or (#alteracao.grupo() == 'CLIENTE_CATEGORIA' and hasAuthority('perm_categoria_cliente_editar_categoria_cliente'))")
    public ItensConfiguracaoService.Item editar(@PathVariable Long id, @RequestBody ItensConfiguracaoService.Alteracao alteracao) { return servico.editar(id, alteracao); }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_CONFIG_SISTEMA','ADM_EMPRESA') or (#grupo == 'CLIENTE_CATEGORIA' and hasAuthority('perm_categoria_cliente_excluir_categoria_cliente'))")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id, @RequestParam String grupo) { servico.excluir(id, grupo); }
}
