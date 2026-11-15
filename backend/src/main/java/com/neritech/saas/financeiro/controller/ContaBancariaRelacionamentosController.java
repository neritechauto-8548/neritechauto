package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.ConfiguracaoBoletoContaBancariaRequest;
import com.neritech.saas.financeiro.dto.ConfiguracaoBoletoContaBancariaResponse;
import com.neritech.saas.financeiro.dto.ContaBancariaContatoRequest;
import com.neritech.saas.financeiro.dto.ContaBancariaContatoResponse;
import com.neritech.saas.financeiro.service.ContaBancariaRelacionamentosService;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/v1/financeiro/contas-bancarias/{contaId}")
@RequiredArgsConstructor
public class ContaBancariaRelacionamentosController {
    private final ContaBancariaRelacionamentosService service;
    private final UsuarioService usuarioService;

    @GetMapping("/contatos")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_bancaria_visualizar_contas_bancarias')")
    public ResponseEntity<List<ContaBancariaContatoResponse>> listarContatos(@PathVariable Long contaId) {
        return ResponseEntity.ok(service.listarContatos(contaId, empresaAtual()));
    }

    @PostMapping("/contatos")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_conta_bancaria_adicionar_contas_bancarias','perm_conta_bancaria_cadastro_contas_bancarias')")
    public ResponseEntity<ContaBancariaContatoResponse> criarContato(
            @PathVariable Long contaId,
            @Valid @RequestBody ContaBancariaContatoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.criarContato(contaId, empresaAtual(), request));
    }

    @PutMapping("/contatos/{contatoId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_bancaria_editar_contas_bancarias')")
    public ResponseEntity<ContaBancariaContatoResponse> atualizarContato(
            @PathVariable Long contaId,
            @PathVariable Long contatoId,
            @Valid @RequestBody ContaBancariaContatoRequest request) {
        return ResponseEntity.ok(service.atualizarContato(contaId, contatoId, empresaAtual(), request));
    }

    @DeleteMapping("/contatos/{contatoId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_bancaria_excluir_contas_bancarias')")
    public ResponseEntity<Void> excluirContato(@PathVariable Long contaId, @PathVariable Long contatoId) {
        service.excluirContato(contaId, contatoId, empresaAtual());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/configuracao-boleto")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_bancaria_visualizar_contas_bancarias')")
    public ResponseEntity<ConfiguracaoBoletoContaBancariaResponse> buscarBoleto(@PathVariable Long contaId) {
        return ResponseEntity.ok(service.buscarBoleto(contaId, empresaAtual()));
    }

    @PutMapping("/configuracao-boleto")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_bancaria_editar_contas_bancarias')")
    public ResponseEntity<ConfiguracaoBoletoContaBancariaResponse> salvarBoleto(
            @PathVariable Long contaId,
            @Valid @RequestBody ConfiguracaoBoletoContaBancariaRequest request) {
        return ResponseEntity.ok(service.salvarBoleto(contaId, empresaAtual(), request));
    }

    private Long empresaAtual() {
        return usuarioService.getCurrentUser().getEmpresaId();
    }
}
