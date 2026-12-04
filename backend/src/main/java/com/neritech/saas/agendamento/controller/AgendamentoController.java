package com.neritech.saas.agendamento.controller;

import com.neritech.saas.agendamento.dto.AgendamentoRequest;
import com.neritech.saas.agendamento.dto.AgendamentoResponse;
import com.neritech.saas.agendamento.dto.AgendamentoCalendarioResponse;
import com.neritech.saas.agendamento.dto.SolicitacaoAgendamentoResponse;
import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import com.neritech.saas.agendamento.service.AgendamentoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import jakarta.validation.constraints.NotNull;

/**
 * Controller REST para Agendamento
 */
@RestController
@RequestMapping({"/v1/agendamentos","/api/agendamentos"})
@RequiredArgsConstructor
public class AgendamentoController {

    public record AtualizarStatusSolicitacao(@NotNull StatusAgendamento status) {}

    private final AgendamentoService service;

    @GetMapping("/solicitacoes")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_VISUALIZAR')")
    public ResponseEntity<List<SolicitacaoAgendamentoResponse>> listarSolicitacoes() {
        return ResponseEntity.ok(service.listarSolicitacoes());
    }

    @PatchMapping("/solicitacoes/{id}/status")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<AgendamentoResponse> atualizarStatusSolicitacao(
            @PathVariable Long id, @Valid @RequestBody AtualizarStatusSolicitacao request) {
        return ResponseEntity.ok(service.atualizarStatusSolicitacao(id, request.status()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<AgendamentoResponse> criar(@Valid @RequestBody AgendamentoRequest request) {
        AgendamentoResponse response = service.criar(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_VISUALIZAR')")
    public ResponseEntity<AgendamentoResponse> buscarPorId(@PathVariable Long id) {
        AgendamentoResponse response = service.buscarPorId(id);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/empresa/{empresaId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_VISUALIZAR')")
    public ResponseEntity<List<AgendamentoResponse>> listarPorEmpresa(@PathVariable Long empresaId) {
        List<AgendamentoResponse> responses = service.listarPorEmpresa(empresaId);
        return ResponseEntity.ok(responses);
    }

    @GetMapping("/empresa/{empresaId}/calendario")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_VISUALIZAR')")
    public ResponseEntity<List<AgendamentoCalendarioResponse>> listarParaCalendario(@PathVariable Long empresaId) {
        return ResponseEntity.ok(service.listarParaCalendario(empresaId));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<AgendamentoResponse> atualizar(@PathVariable Long id,
            @Valid @RequestBody AgendamentoRequest request) {
        AgendamentoResponse response = service.atualizar(id, request);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{id}/cancelamento")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<AgendamentoResponse> cancelar(@PathVariable Long id) {
        return ResponseEntity.ok(service.cancelar(id));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_AGENDAMENTO_EDITAR')")
    public ResponseEntity<Void> deletar(@PathVariable Long id) {
        service.deletar(id);
        return ResponseEntity.noContent().build();
    }
}
