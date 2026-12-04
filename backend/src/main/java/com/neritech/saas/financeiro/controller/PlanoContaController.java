package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.PlanoContaRequest;
import com.neritech.saas.financeiro.dto.PlanoContaResponse;
import com.neritech.saas.financeiro.service.PlanoContaService;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import com.neritech.saas.importacoes.service.ImportacaoExecucaoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;

@RestController
@RequestMapping("/v1/financeiro/plano-contas")
@RequiredArgsConstructor
@Tag(name = "Plano de Contas", description = "GestÃ£o do plano de contas")
public class PlanoContaController {

    private final PlanoContaService service;
    private final UsuarioService usuarioService;
    private final ImportacaoExecucaoService importacoes;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_plano_contas_visualizar_planos_contas')")
    @Operation(summary = "Listar plano de contas")
    public ResponseEntity<Page<PlanoContaResponse>> findAll(
            Pageable pageable) {
        return ResponseEntity.ok(service.findAll(usuarioService.getCurrentUser().getEmpresaId(), pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_plano_contas_visualizar_planos_contas')")
    @Operation(summary = "Buscar conta por ID")
    public ResponseEntity<PlanoContaResponse> findById(
            @PathVariable Long id) {
        return ResponseEntity.ok(service.findById(id, usuarioService.getCurrentUser().getEmpresaId()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_plano_contas_adicionar_planos_contas','perm_plano_contas_cadastro_planos_conta')")
    @Operation(summary = "Criar conta")
    public ResponseEntity<PlanoContaResponse> create(
            @Valid @RequestBody PlanoContaRequest request) {
        var usuario = usuarioService.getCurrentUser();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(usuario.getEmpresaId(), usuario.getId(), request));
    }

    @PostMapping("/importar")
    @org.springframework.transaction.annotation.Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_plano_contas_adicionar_planos_contas','perm_plano_contas_cadastro_planos_conta')")
    @Operation(summary = "Importar contas em lote")
    public ResponseEntity<ResultadoImportacao> importar(
            @RequestBody java.util.List<PlanoContaService.LinhaImportacao> linhas,
            @RequestHeader(value = "X-Importacao-Arquivo", required = false) String nomeArquivo) {
        var usuario = usuarioService.getCurrentUser();
        long execucao = importacoes.iniciar("PLANO_CONTAS", nomeArquivo, linhas == null ? 0 : linhas.size());
        try {
            var resultado = service.importar(usuario.getEmpresaId(), usuario.getId(), linhas);
            importacoes.concluir(execucao, resultado.importados());
            return ResponseEntity.status(HttpStatus.CREATED).body(new ResultadoImportacao(resultado.importados(), execucao));
        } catch (RuntimeException erro) {
            importacoes.rejeitar(execucao);
            throw erro;
        }
    }

    public record ResultadoImportacao(int importados, long execucaoId) {}

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_plano_contas_editar_planos_contas')")
    @Operation(summary = "Atualizar conta")
    public ResponseEntity<PlanoContaResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody PlanoContaRequest request) {
        return ResponseEntity.ok(service.update(id, usuarioService.getCurrentUser().getEmpresaId(), request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_plano_contas_excluir_planos_contas')")
    @Operation(summary = "Excluir conta")
    public ResponseEntity<Void> delete(
            @PathVariable Long id) {
        service.delete(id, usuarioService.getCurrentUser().getEmpresaId());
        return ResponseEntity.noContent().build();
    }
}
