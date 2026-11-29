package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeArtigoConhecimento;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeConhecimentoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/backoffice/suporte/conhecimento")
@RequiredArgsConstructor
@Tag(name = "Backoffice — base de conhecimento")
public class BackofficeConhecimentoController {
    private final BackofficeConhecimentoService service;
    public record ArtigoRequest(@NotBlank @Size(min=3,max=180) String titulo, @NotBlank String categoria,
        @NotBlank @Size(min=10,max=20000) String conteudo, @Min(0) int versao) {}
    public record CriarArtigoRequest(@NotBlank @Size(min=3,max=180) String titulo, @NotBlank String categoria,
        @NotBlank @Size(min=10,max=20000) String conteudo) {}
    public record AtivacaoRequest(@Min(0) int versao, boolean ativo) {}

    @GetMapping @PreAuthorize("hasAuthority('suporte.visualizar')")
    @Operation(summary="Pesquisar artigos internos de suporte")
    public BackofficePageResponse<BackofficeArtigoConhecimento> listar(@RequestParam(defaultValue="0") int pagina,
        @RequestParam(defaultValue="25") int tamanho, @RequestParam(defaultValue="") String busca,
        @RequestParam(required=false) String categoria, @RequestParam(required=false) Boolean ativo) {
        return service.listar(pagina,tamanho,busca,categoria,ativo);
    }

    @GetMapping("/{id}") @PreAuthorize("hasAuthority('suporte.visualizar')")
    public BackofficeArtigoConhecimento obter(@PathVariable long id) { return service.obter(id); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAuthority('suporte.editar')")
    @Operation(summary="Criar artigo interno de suporte")
    public long criar(@Valid @RequestBody CriarArtigoRequest request,@AuthenticationPrincipal BackofficeIdentity admin) {
        return service.criar(request.titulo(),request.categoria(),request.conteudo(),admin);
    }

    @PutMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @PreAuthorize("hasAuthority('suporte.editar')")
    @Operation(summary="Editar artigo com controle de concorrência por versão")
    public void atualizar(@PathVariable long id,@Valid @RequestBody ArtigoRequest request,@AuthenticationPrincipal BackofficeIdentity admin) {
        service.atualizar(id,request.versao(),request.titulo(),request.categoria(),request.conteudo(),admin);
    }

    @PutMapping("/{id}/ativacao") @ResponseStatus(HttpStatus.NO_CONTENT) @PreAuthorize("hasAuthority('suporte.editar')")
    public void ativar(@PathVariable long id,@Valid @RequestBody AtivacaoRequest request,@AuthenticationPrincipal BackofficeIdentity admin) {
        service.ativar(id,request.versao(),request.ativo(),admin);
    }
}
