package com.neritech.saas.ordemservico.controller;

import com.neritech.saas.ordemservico.service.PatioAtividadeService;
import com.neritech.saas.ordemservico.domain.enums.NivelCombustivel;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.core.io.Resource;

@RestController
@RequestMapping("/v1/patio")
public class PatioAtividadeController {
    private final PatioAtividadeService service;
    private final com.neritech.saas.ordemservico.service.PatioMidiaService midias;
    public PatioAtividadeController(PatioAtividadeService service,com.neritech.saas.ordemservico.service.PatioMidiaService midias) { this.service = service;this.midias=midias; }

    @GetMapping("/atividades")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO') or hasAuthority('OS_INCLUIR')")
    public List<PatioAtividadeService.Atividade> atividades(@RequestParam(required=false) String busca,
            @RequestParam(required=false) Long statusId, @RequestParam(required=false) Long situacaoId,
            @RequestParam(required=false) Long diarioId, @RequestParam(required=false) LocalDate inicio,
            @RequestParam(required=false) LocalDate fim, @RequestParam(required=false) Long orcamentistaId,
            @RequestParam(required=false) Boolean atrasado, @RequestParam(defaultValue="ENTRADA") String tipoData,
            @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="100") int size) {
        return service.listar(busca,statusId,situacaoId,diarioId,inicio,fim,orcamentistaId,atrasado,tipoData,page,size);
    }

    @GetMapping("/atividades/opcoes")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO') or hasAuthority('OS_INCLUIR')")
    public PatioAtividadeService.Opcoes opcoes(){return service.opcoes();}

    @GetMapping("/atividades/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public PatioAtividadeService.Atividade atividade(@PathVariable long id) { return service.buscar(id); }

    @PostMapping("/atividades")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_INCLUIR')")
    public PatioAtividadeService.Atividade criar(@Valid @RequestBody CriarAtividade request) {
        return service.criar(new PatioAtividadeService.CriarAtividade(request.clienteId(),request.veiculoId(),
                request.orcamentistaId(),request.statusOSId(),request.situacaoId(),request.diarioId(),
                request.dataEntrada(),request.saidaPrevista(),request.observacaoInicial(),request.gerarOrdemServico(),
                request.quilometragemEntrada(), request.nivelCombustivelEntrada()));
    }

    @PutMapping("/atividades/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public PatioAtividadeService.Atividade atualizar(@PathVariable long id,@Valid @RequestBody AtualizarAtividade request) {
        return service.atualizar(id,new PatioAtividadeService.AtualizarAtividade(request.clienteId(),request.veiculoId(),
                request.orcamentistaId(),request.statusOSId(),request.situacaoId(),request.diarioId(),
                request.dataEntrada(),request.saidaPrevista(),request.observacaoInicial(),request.versao()));
    }

    @PutMapping("/atividades/{id}/recepcao")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public PatioAtividadeService.Atividade registrarRecepcao(@PathVariable long id) {
        return service.registrarRecepcao(id);
    }

    @PutMapping("/atividades/{id}/entrega")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public PatioAtividadeService.Atividade registrarEntrega(@PathVariable long id) {
        return service.registrarEntrega(id);
    }

    @DeleteMapping("/atividades/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EXCLUIR')")
    public void cancelar(@PathVariable long id,@RequestParam int versao) { service.cancelar(id,versao); }

    @GetMapping("/situacoes")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public List<PatioAtividadeService.Situacao> situacoes() { return service.situacoes(); }

    @PostMapping("/situacoes")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public PatioAtividadeService.Situacao criarSituacao(@Valid @RequestBody SituacaoRequest request) {
        return service.criarSituacao(request.nome(),request.cor());
    }

    @PutMapping("/situacoes/{id}/padrao")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public PatioAtividadeService.Situacao situacaoPadrao(@PathVariable long id) { return service.definirSituacaoPadrao(id); }

    @GetMapping("/diarios")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public List<PatioAtividadeService.Diario> diarios(@RequestParam(required=false) String estado) { return service.diarios(estado); }

    @PostMapping("/diarios")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public PatioAtividadeService.Diario criarDiario(@Valid @RequestBody DiarioRequest request) { return service.criarDiario(request.data()); }

    @PutMapping("/diarios/{id}/fechar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public PatioAtividadeService.Diario fecharDiario(@PathVariable long id,@Valid @RequestBody VersaoRequest request) { return service.fecharDiario(id,request.versao()); }

    @PutMapping("/diarios/{diarioId}/atividades/{atividadeId}/situacao/{situacaoId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_ALT_STATUS')")
    public PatioAtividadeService.Atividade mover(@PathVariable long diarioId,@PathVariable long atividadeId,
            @PathVariable long situacaoId,@Valid @RequestBody VersaoRequest request) {
        return service.moverSituacao(atividadeId,diarioId,situacaoId,request.versao());
    }

    @GetMapping("/atividades/{id}/observacoes")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public List<PatioAtividadeService.Observacao> observacoes(@PathVariable long id) { return service.observacoes(id); }

    @PostMapping("/atividades/{id}/observacoes")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public List<PatioAtividadeService.Observacao> adicionarObservacao(@PathVariable long id,@Valid @RequestBody ObservacaoRequest request) {
        return service.adicionarObservacao(id,request.texto());
    }

    @GetMapping("/atividades/{id}/servicos")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public List<PatioAtividadeService.ServicoAtividade> servicos(@PathVariable long id) { return service.servicos(id); }

    @PostMapping("/atividades/{id}/servicos")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public List<PatioAtividadeService.ServicoAtividade> adicionarServico(@PathVariable long id,@Valid @RequestBody ServicoRequest request) {
        return service.adicionarServico(id,request.servicoId(),request.funcionarioId(),request.minutosPrevistos());
    }

    @GetMapping("/atividades/{id}/historico")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public List<PatioAtividadeService.Evento> historico(@PathVariable long id) { return service.historico(id); }

    @GetMapping("/atividades/{id}/midias")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public List<com.neritech.saas.ordemservico.service.PatioMidiaService.Midia> midias(@PathVariable long id) { return midias.listar(id); }

    @PostMapping(value="/atividades/{id}/midias",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public com.neritech.saas.ordemservico.service.PatioMidiaService.Midia adicionarMidia(@PathVariable long id,
            @RequestPart("arquivo") MultipartFile arquivo,@RequestParam(defaultValue="TODOS") String visibilidade) {
        return midias.upload(id,arquivo,visibilidade);
    }

    @GetMapping("/midias/{id}/arquivo")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public ResponseEntity<Resource> downloadMidia(@PathVariable long id) {
        var arquivo=midias.download(id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(arquivo.mime()))
                .header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=\""+arquivo.nome().replace("\"","")+"\"")
                .body(arquivo.recurso());
    }

    @DeleteMapping("/midias/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public void excluirMidia(@PathVariable long id) { midias.excluir(id); }

    public record CriarAtividade(@NotNull Long clienteId,@NotNull Long veiculoId,@NotNull Long orcamentistaId,
            @NotNull Long statusOSId,Long situacaoId,Long diarioId,@NotNull java.time.LocalDateTime dataEntrada,
            @NotNull java.time.LocalDateTime saidaPrevista,@Size(max=2000) String observacaoInicial,Boolean gerarOrdemServico,
            @PositiveOrZero Integer quilometragemEntrada,NivelCombustivel nivelCombustivelEntrada) {}
    public record AtualizarAtividade(@NotNull Long clienteId,@NotNull Long veiculoId,@NotNull Long orcamentistaId,
            @NotNull Long statusOSId,Long situacaoId,Long diarioId,@NotNull java.time.LocalDateTime dataEntrada,
            @NotNull java.time.LocalDateTime saidaPrevista,@Size(max=2000) String observacaoInicial,@NotNull Integer versao) {}
    public record SituacaoRequest(@NotBlank @Size(max=80) String nome,@NotBlank String cor) {}
    public record DiarioRequest(@NotNull LocalDate data) {}
    public record VersaoRequest(@NotNull Integer versao) {}
    public record ObservacaoRequest(@NotBlank @Size(max=2000) String texto) {}
    public record ServicoRequest(@NotNull Long servicoId,Long funcionarioId,@NotNull Integer minutosPrevistos) {}
}
