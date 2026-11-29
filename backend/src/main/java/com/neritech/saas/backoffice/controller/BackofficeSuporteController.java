package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeChamadoDetalhe;
import com.neritech.saas.backoffice.dto.BackofficeChamadoResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.dto.BackofficeResponsavelSuporte;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeSuporteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/v1/backoffice/suporte/chamados")
@RequiredArgsConstructor
@Tag(name = "Backoffice — suporte")
public class BackofficeSuporteController {
    private final BackofficeSuporteService service;
    public record CriarRequest(@Positive long empresaId, @NotBlank @Size(max=160) String solicitanteNome,
        @Email @Size(max=254) String solicitanteEmail, @NotBlank @Size(max=180) String assunto,
        @NotBlank String categoria, @NotBlank String prioridade, @NotBlank @Size(min=3,max=4000) String descricao) {}
    public record InteracaoRequest(@NotBlank String tipo, @NotBlank @Size(min=3,max=4000) String conteudo, String novoStatus) {}
    public record ResponsavelRequest(@jakarta.validation.constraints.Positive Long responsavelId) {}

    @GetMapping @PreAuthorize("hasAuthority('suporte.visualizar')")
    @Operation(summary="Listar chamados da fila administrativa")
    public BackofficePageResponse<BackofficeChamadoResumo> listar(@RequestParam(defaultValue="0") int pagina,
        @RequestParam(defaultValue="25") int tamanho, @RequestParam(defaultValue="") String busca,
        @RequestParam(required=false) String status, @RequestParam(required=false) String categoria,
        @RequestParam(required=false) String prioridade) { return service.listar(pagina,tamanho,busca,status,categoria,prioridade); }

    @GetMapping("/{id}") @PreAuthorize("hasAuthority('suporte.visualizar')")
    public BackofficeChamadoDetalhe obter(@PathVariable long id) { return service.obter(id); }

    @GetMapping("/responsaveis") @PreAuthorize("hasAuthority('suporte.visualizar')")
    @Operation(summary="Listar responsáveis administrativos ativos da equipe de suporte")
    public java.util.List<BackofficeResponsavelSuporte> listarResponsaveis() { return service.listarResponsaveis(); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAuthority('suporte.editar')")
    @Operation(summary="Criar um chamado manual de suporte para uma empresa")
    public long criar(@Valid @RequestBody CriarRequest request, @AuthenticationPrincipal BackofficeIdentity admin) {
        return service.criar(request.empresaId(),request.solicitanteNome(),request.solicitanteEmail(),request.assunto(),request.categoria(),request.prioridade(),request.descricao(),admin);
    }

    @PostMapping("/{id}/interacoes") @ResponseStatus(HttpStatus.NO_CONTENT) @PreAuthorize("hasAuthority('suporte.editar')")
    @Operation(summary="Adicionar nota interna ou atualizar o estado do chamado")
    public void interagir(@PathVariable long id,@Valid @RequestBody InteracaoRequest request,@AuthenticationPrincipal BackofficeIdentity admin) {
        service.interagir(id,request.tipo(),request.conteudo(),request.novoStatus(),admin);
    }

    @PutMapping("/{id}/responsavel") @ResponseStatus(HttpStatus.NO_CONTENT) @PreAuthorize("hasAuthority('suporte.editar')")
    @Operation(summary="Atribuir ou remover o responsável por um chamado")
    public void atribuir(@PathVariable long id,@Valid @RequestBody ResponsavelRequest request,@AuthenticationPrincipal BackofficeIdentity admin) {
        service.atribuir(id,request.responsavelId(),admin);
    }
}
