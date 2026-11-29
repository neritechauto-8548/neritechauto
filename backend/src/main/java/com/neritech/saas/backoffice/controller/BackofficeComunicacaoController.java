package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeComunicacao;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeComunicacaoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/backoffice/comunicacao")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('comunicacao.editar')")
@Tag(name = "Backoffice — comunicação")
public class BackofficeComunicacaoController {
    private final BackofficeComunicacaoService service;
    public record ComunicadoRequest(@NotBlank @Size(min=3,max=180) String titulo,
            @NotBlank @Size(min=10,max=20000) String conteudo, @NotBlank String audiencia,
            @Positive Long planoId, @Positive Long empresaId, @PositiveOrZero int versao) {}
    public record EstadoRequest(@PositiveOrZero int versao, boolean ativo) {}
    public record ArquivarRequest(@PositiveOrZero int versao, boolean arquivado) {}
    public record ModeloRequest(@NotBlank @Size(min=3,max=80) String codigo,
            @NotBlank @Size(min=3,max=120) String nome, @NotBlank @Size(min=3,max=180) String assunto,
            @NotBlank @Size(min=10,max=20000) String corpoTexto, @PositiveOrZero int versao) {}
    public record ModeloEdicaoRequest(@NotBlank @Size(min=3,max=120) String nome,
            @NotBlank @Size(min=3,max=180) String assunto, @NotBlank @Size(min=10,max=20000) String corpoTexto,
            @PositiveOrZero int versao) {}

    @GetMapping("/opcoes")
    @Operation(summary="Consultar planos e empresas disponíveis para segmentar rascunhos")
    public BackofficeComunicacao.Opcoes opcoes(@RequestParam(defaultValue="") String busca) { return service.opcoes(busca); }

    @GetMapping("/comunicados")
    public BackofficePageResponse<BackofficeComunicacao.Comunicado> comunicados(
            @RequestParam(defaultValue="0") int pagina, @RequestParam(defaultValue="25") int tamanho,
            @RequestParam(defaultValue="") String busca, @RequestParam(required=false) String status) {
        return service.listarComunicados(pagina,tamanho,busca,status);
    }

    @PostMapping("/comunicados") @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary="Criar rascunho de comunicado sem iniciar envio")
    public long criarComunicado(@Valid @RequestBody ComunicadoRequest request, @AuthenticationPrincipal BackofficeIdentity admin) {
        return service.criarComunicado(request.titulo(),request.conteudo(),request.audiencia(),request.planoId(),request.empresaId(),admin);
    }

    @PutMapping("/comunicados/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void atualizarComunicado(@PathVariable @Positive long id, @Valid @RequestBody ComunicadoRequest request,
                                    @AuthenticationPrincipal BackofficeIdentity admin) {
        service.atualizarComunicado(id,request.titulo(),request.conteudo(),request.audiencia(),request.planoId(),request.empresaId(),request.versao(),admin);
    }

    @PutMapping("/comunicados/{id}/arquivo") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void arquivar(@PathVariable @Positive long id, @Valid @RequestBody ArquivarRequest request,
                         @AuthenticationPrincipal BackofficeIdentity admin) {
        service.arquivarComunicado(id,request.versao(),request.arquivado(),admin);
    }

    @GetMapping("/modelos-email")
    public BackofficePageResponse<BackofficeComunicacao.ModeloEmail> modelos(
            @RequestParam(defaultValue="0") int pagina, @RequestParam(defaultValue="25") int tamanho,
            @RequestParam(defaultValue="") String busca, @RequestParam(required=false) Boolean ativo) {
        return service.listarModelos(pagina,tamanho,busca,ativo);
    }

    @PostMapping("/modelos-email") @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary="Salvar um modelo de e-mail como rascunho, sem enviar mensagens")
    public long criarModelo(@Valid @RequestBody ModeloRequest request, @AuthenticationPrincipal BackofficeIdentity admin) {
        return service.criarModelo(request.codigo(),request.nome(),request.assunto(),request.corpoTexto(),admin);
    }

    @PutMapping("/modelos-email/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void atualizarModelo(@PathVariable @Positive long id,@Valid @RequestBody ModeloEdicaoRequest request,
                                @AuthenticationPrincipal BackofficeIdentity admin) {
        service.atualizarModelo(id,request.nome(),request.assunto(),request.corpoTexto(),request.versao(),admin);
    }

    @PutMapping("/modelos-email/{id}/ativacao") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ativarModelo(@PathVariable @Positive long id,@Valid @RequestBody EstadoRequest request,
                             @AuthenticationPrincipal BackofficeIdentity admin) {
        service.ativarModelo(id,request.versao(),request.ativo(),admin);
    }
}
