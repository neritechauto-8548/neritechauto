package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.FluxoCaixaRequest;
import com.neritech.saas.financeiro.dto.FluxoCaixaResponse;
import com.neritech.saas.financeiro.dto.EstornoFluxoCaixaRequest;
import com.neritech.saas.financeiro.dto.ReciboEmBrancoRequest;
import com.neritech.saas.financeiro.dto.FluxoCaixaOpcoesResponse;
import com.neritech.saas.financeiro.service.ReciboMovimentacaoService;
import com.neritech.saas.financeiro.service.FluxoCaixaService;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping({"/v1/financeiro/fluxo-caixa", "/api/v1/financeiro/fluxo-caixa"})
@RequiredArgsConstructor
@Tag(name = "Fluxo de Caixa", description = "GestÃ£o de fluxo de caixa")
public class FluxoCaixaController {

    private final FluxoCaixaService service;
    private final UsuarioService usuarioService;
    private final ReciboMovimentacaoService recibos;
    private final JdbcTemplate jdbc;

    @GetMapping("/opcoes")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_visualizar_movimento_caixa')")
    @Operation(summary = "Listar opções necessárias para lançamentos bancários")
    public ResponseEntity<FluxoCaixaOpcoesResponse> opcoes() {
        Long empresa = usuarioService.getCurrentUser().getEmpresaId();
        var dadosEmpresa = jdbc.queryForMap(
                "select coalesce(nullif(nome_fantasia,''), razao_social) as nome, coalesce(cnpj,'') as documento from empresa where id = ?",
                empresa);
        var contas = jdbc.query(
                "select id, banco_nome, right(conta, 4) as conta_final from contas_bancarias where empresa_id = ? and ativo = true order by banco_nome, conta",
                (rs, row) -> new FluxoCaixaOpcoesResponse.Conta(rs.getLong("id"), rs.getString("banco_nome"), rs.getString("conta_final")), empresa);
        var planos = jdbc.query(
                "select id, codigo, nome from fin_plano_contas where empresa_id = ? and ativo = true and aceita_lancamento = true order by codigo",
                (rs, row) -> new FluxoCaixaOpcoesResponse.Plano(rs.getLong("id"), rs.getString("codigo"), rs.getString("nome")), empresa);
        var tipos = jdbc.query(
                "select id, descricao from fin_tipos_documento where empresa_id = ? and ativo = true order by descricao",
                (rs, row) -> new FluxoCaixaOpcoesResponse.TipoDocumento(rs.getLong("id"), rs.getString("descricao")), empresa);
        var funcionarios = jdbc.query(
                "select id, nome_completo from funcionarios where empresa_id = ? and status = 'ATIVO' order by nome_completo",
                (rs, row) -> new FluxoCaixaOpcoesResponse.Funcionario(rs.getLong("id"), rs.getString("nome_completo")), empresa);
        return ResponseEntity.ok(new FluxoCaixaOpcoesResponse(
                String.valueOf(dadosEmpresa.get("nome")), String.valueOf(dadosEmpresa.get("documento")),
                contas, planos, tipos, funcionarios));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_visualizar_movimento_caixa')")
    @Operation(summary = "Listar lançamentos de fluxo de caixa")
    public ResponseEntity<Page<FluxoCaixaResponse>> findAll(
            @RequestParam(required = false) Long empresaId,
            @RequestParam(required = false) Long contaBancariaId,
            @RequestParam(required = false) Long centroCustoId,
            @RequestParam(required = false) java.time.LocalDate dataInicio,
            @RequestParam(required = false) java.time.LocalDate dataFim,
            @RequestParam(required = false, defaultValue = "false") Boolean includeClosed,
            @RequestParam(required = false) String termo,
            @RequestParam(required = false) com.neritech.saas.financeiro.domain.enums.TipoMovimentacao tipoMovimentacao,
            Pageable pageable) {
        validarPeriodo(dataInicio, dataFim);
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.ok(service.findAll(empresa, contaBancariaId, centroCustoId, dataInicio, dataFim, includeClosed, termo, tipoMovimentacao, pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_visualizar_movimento_caixa')")
    @Operation(summary = "Buscar lanÃ§amento por ID")
    public ResponseEntity<FluxoCaixaResponse> findById(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.ok(service.findById(id, empresa));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_adicionar_movimento_caixa')")
    @Operation(summary = "Criar lanÃ§amento")
    public ResponseEntity<FluxoCaixaResponse> create(
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody FluxoCaixaRequest request) {
        Long empresa = empresaDaSessao(empresaId);
        var usuario = usuarioService.getCurrentUser();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(empresa, usuario.getId(), request));
    }

    @PostMapping("/{id}/estorno")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_estornar_lancamento_bancario')")
    @Operation(summary = "Estornar lançamento bancário")
    public ResponseEntity<FluxoCaixaResponse> estornar(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody EstornoFluxoCaixaRequest request) {
        var usuario = usuarioService.getCurrentUser();
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.status(HttpStatus.CREATED).body(service.estornar(id, empresa, usuario.getId(), request));
    }

    @GetMapping(value = "/{id}/recibo-oficina", produces = org.springframework.http.MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_visualizar_movimento_caixa')")
    public ResponseEntity<byte[]> reciboOficina(@PathVariable Long id) {
        Long empresa = usuarioService.getCurrentUser().getEmpresaId();
        return pdf("recibo-oficina-" + id + ".pdf", recibos.reciboOficina(empresa, id));
    }

    @GetMapping(value = "/{id}/recibo-duas-vias", produces = org.springframework.http.MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_visualizar_movimento_caixa')")
    public ResponseEntity<byte[]> reciboDuasVias(@PathVariable Long id,
            @RequestParam Long funcionarioId,
            @RequestParam(defaultValue = "false") boolean exibirCpfFuncionario,
            @RequestParam(defaultValue = "false") boolean usarNomeEmpresa) {
        Long empresa = usuarioService.getCurrentUser().getEmpresaId();
        return pdf("recibo-duas-vias-" + id + ".pdf", recibos.reciboDuasVias(empresa, id, funcionarioId, exibirCpfFuncionario, usarNomeEmpresa));
    }

    @PostMapping(value = "/recibo-em-branco", produces = org.springframework.http.MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_visualizar_movimento_caixa')")
    public ResponseEntity<byte[]> reciboEmBranco(@Valid @RequestBody ReciboEmBrancoRequest request) {
        Long empresa = usuarioService.getCurrentUser().getEmpresaId();
        return pdf("recibo-em-branco.pdf", recibos.reciboEmBranco(empresa, request));
    }

    private ResponseEntity<byte[]> pdf(String filename, byte[] content) {
        return ResponseEntity.ok().header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                "inline; filename=\"" + filename + "\"").contentType(org.springframework.http.MediaType.APPLICATION_PDF).body(content);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_editar_lancamento_bancario')")
    @Operation(summary = "Atualizar lanÃ§amento")
    public ResponseEntity<FluxoCaixaResponse> update(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId,
            @Valid @RequestBody FluxoCaixaRequest request) {
        Long empresa = empresaDaSessao(empresaId);
        return ResponseEntity.ok(service.update(id, empresa, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lancamento_bancario_editar_lancamento_bancario')")
    @Operation(summary = "Excluir lanÃ§amento")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @RequestParam(required = false) Long empresaId) {
        Long empresa = empresaDaSessao(empresaId);
        service.delete(id, empresa);
        return ResponseEntity.noContent().build();
    }

    private Long empresaDaSessao(Long empresaIdSolicitada) {
        Long empresaDaSessao = usuarioService.getCurrentUser().getEmpresaId();
        if (empresaIdSolicitada != null && !empresaIdSolicitada.equals(empresaDaSessao)) {
            throw new AccessDeniedException("A empresa solicitada não corresponde à empresa da sessão.");
        }
        return empresaDaSessao;
    }

    private void validarPeriodo(java.time.LocalDate dataInicio, java.time.LocalDate dataFim) {
        if (dataInicio != null && dataFim != null && dataInicio.isAfter(dataFim)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "A data inicial deve ser anterior ou igual à data final.");
        }
    }
}
