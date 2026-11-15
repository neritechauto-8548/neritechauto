package com.neritech.saas.gestaoUsuarios.controller;

import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioRequest;
import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioResponse;
import com.neritech.saas.gestaoUsuarios.service.GrupoUsuarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

@RestController
@RequestMapping("/v1/grupos-usuarios")
@RequiredArgsConstructor
@Tag(name = "Grupos de usuários", description = "Gestão de grupos e permissões associadas")
public class GrupoUsuarioController {

    private final GrupoUsuarioService grupoUsuarioService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_matriz_visualizar_grupos_usuarios')")
    @Operation(summary = "Listar grupos", description = "Retorna os grupos cadastrados na empresa")
    public ResponseEntity<Page<GrupoUsuarioResponse>> findAll(@RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean ativo, Pageable pageable) {
        return ResponseEntity.ok(grupoUsuarioService.buscar(q, ativo, pageable));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_matriz_adicionar_grupos_usuarios')")
    @Operation(summary = "Criar grupo", description = "Cria um grupo de usuários")
    public ResponseEntity<GrupoUsuarioResponse> create(@Valid @RequestBody GrupoUsuarioRequest request) {
        return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED).body(grupoUsuarioService.criar(request));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_matriz_visualizar_grupos_usuarios', 'perm_matriz_gerenciar_permissoes_grupo')")
    @Operation(summary = "Buscar grupo por ID", description = "Retorna os detalhes de um grupo")
    public ResponseEntity<GrupoUsuarioResponse> findById(@PathVariable Long id) {
        return ResponseEntity.ok(grupoUsuarioService.buscarPorId(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_matriz_gerenciar_permissoes_grupo')")
    @Operation(summary = "Atualizar grupo", description = "Atualiza os dados e permissões de um grupo")
    public ResponseEntity<GrupoUsuarioResponse> update(@PathVariable Long id, @Valid @RequestBody GrupoUsuarioRequest request) {
        return ResponseEntity.ok(grupoUsuarioService.atualizar(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_matriz_excluir_grupo_usuario')")
    @Operation(summary = "Excluir grupo", description = "Exclui um grupo sem usuários vinculados")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        grupoUsuarioService.excluir(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/historico")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_matriz_visualizar_grupos_usuarios', 'perm_matriz_gerenciar_permissoes_grupo')")
    public ResponseEntity<Page<com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioAlteracaoResponse>> history(
            @PathVariable Long id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(grupoUsuarioService.historico(id, page, size));
    }
}
