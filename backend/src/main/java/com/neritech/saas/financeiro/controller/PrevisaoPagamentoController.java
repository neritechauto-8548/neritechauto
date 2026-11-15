package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.domain.PrevisaoPagamento;
import com.neritech.saas.financeiro.domain.enums.StatusTitulo;
import com.neritech.saas.financeiro.domain.enums.TipoTitulo;
import com.neritech.saas.financeiro.dto.*;
import com.neritech.saas.financeiro.repository.PrevisaoPagamentoRepository;
import com.neritech.saas.financeiro.service.ContasPagarService;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping({"/v1/financeiro/previsoes-pagamento", "/api/v1/financeiro/previsoes-pagamento"})
@RequiredArgsConstructor
public class PrevisaoPagamentoController {
    private final PrevisaoPagamentoRepository repository;
    private final ContasPagarService contasPagar;
    private final UsuarioService usuarioService;
    private final JdbcTemplate jdbc;

    @GetMapping
    public List<PrevisaoPagamentoResponse> listar(@RequestParam(required=false) Long empresaId) {
        Long empresa = empresa(empresaId);
        return repository.findByEmpresaIdOrderByDescricaoAsc(empresa).stream().map(p -> response(p, empresa)).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PrevisaoPagamentoResponse criar(@RequestParam(required=false) Long empresaId, @Valid @RequestBody PrevisaoPagamentoRequest request) {
        Long empresa = empresa(empresaId); validar(request, empresa);
        PrevisaoPagamento p = new PrevisaoPagamento(); p.setEmpresaId(empresa); preencher(p, request);
        return response(repository.save(p), empresa);
    }

    @PutMapping("/{id}")
    public PrevisaoPagamentoResponse editar(@PathVariable Long id, @RequestParam(required=false) Long empresaId, @Valid @RequestBody PrevisaoPagamentoRequest request) {
        Long empresa = empresa(empresaId); validar(request, empresa);
        PrevisaoPagamento p = repository.findByIdAndEmpresaId(id, empresa).orElseThrow(() -> new EntityNotFoundException("Previsão não encontrada"));
        preencher(p, request); return response(repository.save(p), empresa);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id, @RequestParam(required=false) Long empresaId) {
        repository.delete(repository.findByIdAndEmpresaId(id, empresa(empresaId)).orElseThrow(() -> new EntityNotFoundException("Previsão não encontrada")));
    }

    @PostMapping("/gerar")
    @Transactional
    public List<?> gerar(@RequestParam(required=false) Long empresaId, @Valid @RequestBody GerarPrevisoesPagamentoRequest request) {
        Long empresa = empresa(empresaId);
        if (request.fim().isBefore(request.inicio()) || java.time.temporal.ChronoUnit.DAYS.between(request.inicio(), request.fim()) > 366)
            throw new IllegalArgumentException("O intervalo deve ter no máximo um ano.");
        List<PrevisaoPagamento> previsoes = repository.findByEmpresaIdOrderByDescricaoAsc(empresa).stream().filter(PrevisaoPagamento::isAtivo).toList();
        List<Object> criadas = new ArrayList<>();
        boolean semanal = "SEMANA".equalsIgnoreCase(request.tipoGeracao());
        for (PrevisaoPagamento p : previsoes) {
            for (LocalDate venc = request.inicio(); !venc.isAfter(request.fim()); venc = venc.plusDays(semanal ? 7 : 1)) {
                if (!semanal && venc.getDayOfMonth() != Math.min(p.getDiaPagamento(), venc.lengthOfMonth())) continue;
                String numero = "PREV-" + p.getId() + "-" + venc.toString().replace("-", "");
                if (jdbc.queryForObject("select exists(select 1 from fin_contas_pagar where empresa_id=? and numero_titulo=?)", Boolean.class, empresa, numero)) continue;
                var dto = new ContasPagarRequest(p.getDescricao(), p.getFornecedorId(), p.getFuncionarioId(), p.getTipoFavorecido(), p.getTipoDocumentoId(), java.math.BigDecimal.ZERO, null, null, p.getNumeroDocumento(), Boolean.TRUE.equals(request.dataEmissaoNoVencimento()) ? venc : LocalDate.now(), venc, null, null, p.getValor(), java.math.BigDecimal.ZERO, java.math.BigDecimal.ZERO, java.math.BigDecimal.ZERO, java.math.BigDecimal.ZERO, p.getValor(), StatusTitulo.ABERTO, TipoTitulo.OUTROS, null, p.getContaBancariaId(), p.getCentroCustoId(), p.getPlanoContasId(), numero, null, "Gerada a partir de previsão de pagamento");
                criadas.add(contasPagar.create(empresa, dto));
            }
        }
        return criadas;
    }

    private Long empresa(Long id) { return id != null ? id : usuarioService.getCurrentUser().getEmpresaId(); }
    private void preencher(PrevisaoPagamento p, PrevisaoPagamentoRequest r) {
        p.setTipoFavorecido(r.tipoFavorecido()); p.setFornecedorId(r.fornecedorId()); p.setFuncionarioId(r.funcionarioId());
        p.setDescricao(r.descricao()); p.setNumeroDocumento(r.numeroDocumento()); p.setPlanoContasId(r.planoContasId());
        p.setTipoDocumentoId(r.tipoDocumentoId()); p.setCentroCustoId(r.centroCustoId()); p.setContaBancariaId(r.contaBancariaId());
        p.setDiaPagamento(r.diaPagamento()); p.setValor(r.valor()); p.setAtivo(true);
    }
    private void validar(PrevisaoPagamentoRequest r, Long empresa) {
        boolean fornecedor = "FORNECEDOR".equals(r.tipoFavorecido());
        if (!fornecedor && !"FUNCIONARIO".equals(r.tipoFavorecido())) throw new IllegalArgumentException("Tipo de favorecido inválido.");
        if ((fornecedor && r.funcionarioId() != null) || (!fornecedor && r.fornecedorId() != null)) throw new IllegalArgumentException("Informe somente o favorecido selecionado.");
        String table = fornecedor ? "fornecedores" : "funcionarios"; Long id = fornecedor ? r.fornecedorId() : r.funcionarioId();
        if (id == null || !jdbc.queryForObject("select exists(select 1 from " + table + " where id=? and empresa_id=?)", Boolean.class, id, empresa)) throw new EntityNotFoundException("Favorecido não encontrado na empresa.");
        if (r.planoContasId() == null || !jdbc.queryForObject("select exists(select 1 from fin_plano_contas where id=? and empresa_id=?)", Boolean.class, r.planoContasId(), empresa)) throw new EntityNotFoundException("Plano de contas não encontrado.");
        if (r.tipoDocumentoId() == null || !jdbc.queryForObject("select exists(select 1 from fin_tipos_documento where id=? and empresa_id=?)", Boolean.class, r.tipoDocumentoId(), empresa)) throw new EntityNotFoundException("Tipo de documento não encontrado.");
        if (r.centroCustoId() != null && !jdbc.queryForObject("select exists(select 1 from departamentos_contabio where id=? and empresa_id=?)", Boolean.class, r.centroCustoId(), empresa)) throw new EntityNotFoundException("Centro de custo não encontrado.");
        if (r.contaBancariaId() != null && !jdbc.queryForObject("select exists(select 1 from contas_bancarias where id=? and empresa_id=?)", Boolean.class, r.contaBancariaId(), empresa)) throw new EntityNotFoundException("Conta bancária não encontrada.");
    }
    private PrevisaoPagamentoResponse response(PrevisaoPagamento p, Long empresa) {
        String table = "FORNECEDOR".equals(p.getTipoFavorecido()) ? "fornecedores" : "funcionarios";
        String nome = "FORNECEDOR".equals(p.getTipoFavorecido())
                ? jdbc.queryForObject("select coalesce(nullif(nome_fantasia,''),razao_social) from fornecedores where id=? and empresa_id=?", String.class, p.getFornecedorId(), empresa)
                : jdbc.queryForObject("select nome_completo from funcionarios where id=? and empresa_id=?", String.class, p.getFuncionarioId(), empresa);
        return new PrevisaoPagamentoResponse(p.getId(), empresa, p.getTipoFavorecido(), p.getFornecedorId(), p.getFuncionarioId(), nome, p.getDescricao(), p.getNumeroDocumento(), p.getPlanoContasId(), p.getTipoDocumentoId(), p.getCentroCustoId(), p.getContaBancariaId(), p.getDiaPagamento(), p.getValor(), p.isAtivo());
    }
}
