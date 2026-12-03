package com.neritech.saas.ordemservico.controller;

import com.neritech.saas.ordemservico.dto.OrdemServicoRequest;
import com.neritech.saas.ordemservico.dto.OrdemServicoResponse;
import com.neritech.saas.ordemservico.domain.enums.MetodoAprovacao;
import com.neritech.saas.ordemservico.service.OrdemServicoService;
import com.neritech.saas.ordemservico.service.ConsultaOrdemServicoService;
import com.neritech.saas.ordemservico.service.PatioAtividadeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping({"/v1/ordens-servico","/api/v1/ordens-servico"})
@Tag(name = "Ordens de Serviço", description = "Gerenciamento de ordens de serviço")
public class OrdemServicoController {

    private final OrdemServicoService service;
    private final PatioAtividadeService atividades;
    private final ConsultaOrdemServicoService consulta;

    public OrdemServicoController(OrdemServicoService service, PatioAtividadeService atividades,
                                  ConsultaOrdemServicoService consulta) {
        this.service = service;
        this.atividades = atividades;
        this.consulta = consulta;
    }

    @GetMapping("/consulta")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public Page<ConsultaOrdemServicoService.Linha> consultar(@Valid @ModelAttribute ConsultaOrdemServicoService.Filtro filtro,
                                                          Pageable pageable) {
        return consulta.consultar(filtro, pageable);
    }

    @GetMapping("/consulta/opcoes")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public ConsultaOrdemServicoService.Opcoes opcoesConsulta() {
        return consulta.opcoes();
    }

    @GetMapping("/consulta/indicadores")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    public java.util.List<ConsultaOrdemServicoService.Indicador> indicadores(
            @Valid @ModelAttribute ConsultaOrdemServicoService.Filtro filtro) {
        return consulta.indicadores(filtro);
    }

    public record EtiquetaRequest(@Positive Long etiquetaId, @NotNull @PositiveOrZero Integer versao) {}
    public record AutorizacaoRequest(@NotNull MetodoAprovacao metodo, @NotNull @PositiveOrZero Integer versao) {}
    public record AlteracaoStatusRequest(@NotNull @Positive Long statusId, @NotNull @PositiveOrZero Integer versao) {}
    public record ImportacaoRequest(@NotNull @Size(min = 1, max = 50)
                                    java.util.List<@NotNull @Valid OrdemServicoRequest> ordens) {}

    @PostMapping("/importacao")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_INCLUIR') and hasAuthority('perm_orcamento_importar_orcamento')")
    public ResponseEntity<OrdemServicoService.ResultadoImportacao> importar(@Valid @RequestBody ImportacaoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.importar(request.ordens()));
    }

    @PutMapping("/{id}/etiqueta")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public ResponseEntity<Void> atualizarEtiqueta(@PathVariable Long id, @Valid @RequestBody EtiquetaRequest request) {
        service.atualizarEtiqueta(id, request.etiquetaId(), request.versao());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/autorizacao")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public OrdemServicoResponse autorizar(@PathVariable Long id, @Valid @RequestBody AutorizacaoRequest request) {
        return service.autorizar(id, request.metodo(), request.versao());
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    public OrdemServicoResponse alterarStatus(@PathVariable Long id, @Valid @RequestBody AlteracaoStatusRequest request) {
        return service.alterarStatus(id, request.statusId(), request.versao());
    }

    @GetMapping("/abertura/opcoes")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('OS_INCLUIR', 'OS_EDITAR', 'GERAL_USUARIO')")
    public OrdemServicoService.OpcoesAbertura opcoesAbertura() {
        return service.opcoesAbertura();
    }

    public record AberturaRequest(@NotNull @Valid OrdemServicoRequest ordem, boolean gerarAtividade) {}

    @PostMapping("/abertura")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_INCLUIR')")
    public ResponseEntity<OrdemServicoResponse> abrir(@Valid @RequestBody AberturaRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(atividades.abrirOrdem(request.ordem(), request.gerarAtividade()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_INCLUIR')")
    @Operation(summary = "Criar nova ordem de serviço")
    public ResponseEntity<OrdemServicoResponse> create(@Valid @RequestBody OrdemServicoRequest request) {
        OrdemServicoResponse response = service.create(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/venda-balcao/empresa/{empresaId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_venda_visualizar_vendas')")
    public Page<com.neritech.saas.ordemservico.dto.VendaDiretaListaResponse> listarVendasDiretas(
            @PathVariable Long empresaId,
            @RequestParam(required = false) String busca,
            @RequestParam(required = false) String situacao,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
            Pageable pageable) {
        return service.listarVendasDiretas(empresaId, busca, situacao, de, ate, pageable);
    }

    @GetMapping("/venda-balcao/empresa/{empresaId}/indicadores")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_venda_visualizar_vendas')")
    public java.util.List<com.neritech.saas.ordemservico.dto.VendaDiretaIndicadorResponse> indicadoresVendasDiretas(
            @PathVariable Long empresaId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        return service.indicadoresVendasDiretas(empresaId, de, ate);
    }

    @GetMapping("/venda-balcao/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_venda_visualizar_vendas', 'perm_venda_editar_venda')")
    public OrdemServicoResponse buscarVendaDireta(@PathVariable Long id) {
        return service.findVendaDireta(id);
    }

    @PostMapping("/venda-balcao")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_venda_criar_nova_venda')")
    @Operation(summary = "Criar nova Venda Balcão (PDV)")
    public ResponseEntity<OrdemServicoResponse> criarVendaBalcao(@Valid @RequestBody com.neritech.saas.ordemservico.dto.VendaBalcaoRequest request) {
        OrdemServicoResponse response = service.criarVendaBalcao(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/venda-balcao/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_venda_editar_venda')")
    public ResponseEntity<OrdemServicoResponse> atualizarVendaBalcao(@PathVariable Long id,
            @Valid @RequestBody com.neritech.saas.ordemservico.dto.VendaBalcaoRequest request) {
        return ResponseEntity.ok(service.atualizarVendaBalcao(id, request));
    }

    @PostMapping("/venda-balcao/{id}/autorizar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_venda_autorizar_venda')")
    public ResponseEntity<OrdemServicoResponse> autorizarVendaBalcao(@PathVariable Long id) {
        return ResponseEntity.ok(service.autorizarVendaBalcao(id));
    }

    @PostMapping("/venda-balcao/{id}/cancelar")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_venda_cancelar_venda')")
    public ResponseEntity<OrdemServicoResponse> cancelarVendaBalcao(@PathVariable Long id) {
        return ResponseEntity.ok(service.cancelarVendaBalcao(id));
    }


    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    @Operation(summary = "Buscar ordem de serviço por ID")
    public ResponseEntity<OrdemServicoResponse> findById(@PathVariable Long id) {
        OrdemServicoResponse response = service.findById(id);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/empresa/{empresaId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    @Operation(summary = "Listar ordens de serviço por empresa")
    public ResponseEntity<Page<OrdemServicoResponse>> findByEmpresaId(
            @PathVariable Long empresaId,
            @RequestParam(required = false, defaultValue = "SERVICO") String tipo,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            Pageable pageable) {
        Page<OrdemServicoResponse> response = service.findByEmpresaId(empresaId, tipo, search, status, pageable);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/cliente/{clienteId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    @Operation(summary = "Listar ordens de serviço por cliente")
    public ResponseEntity<Page<OrdemServicoResponse>> findByClienteId(
            @PathVariable Long clienteId,
            Pageable pageable) {
        return ResponseEntity.ok(service.findByClienteId(clienteId, pageable));
    }

    @GetMapping("/empresa/{empresaId}/status/{statusId}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_USUARIO')")
    @Operation(summary = "Listar ordens de serviço por empresa e status")
    public ResponseEntity<Page<OrdemServicoResponse>> findByEmpresaIdAndStatusId(
            @PathVariable Long empresaId,
            @PathVariable Long statusId,
            Pageable pageable) {
        Page<OrdemServicoResponse> response = service.findByEmpresaIdAndStatusId(empresaId, statusId, pageable);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    @Operation(summary = "Atualizar ordem de serviço")
    public ResponseEntity<OrdemServicoResponse> update(
            @PathVariable Long id,
            @RequestParam(required = false) Integer versao,
            @Valid @RequestBody OrdemServicoRequest request) {
        OrdemServicoResponse response = service.update(id, request, versao);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EXCLUIR')")
    @Operation(summary = "Deletar ordem de serviço")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/enviar-email")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('OS_EDITAR')")
    @Operation(summary = "Enviar orçamento/OS por e-mail")
    public ResponseEntity<Void> enviarEmail(
            @PathVariable Long id,
            @RequestParam(required = false) String emailDestino) {
        service.enviarOrcamentoEmail(id, emailDestino);
        return ResponseEntity.ok().build();
    }
}
