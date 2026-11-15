package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.CondicaoPagamento;
import com.neritech.saas.financeiro.domain.TipoDocumentoFinanceiro;
import com.neritech.saas.financeiro.domain.TipoDocumentoParcela;
import com.neritech.saas.financeiro.dto.*;
import com.neritech.saas.financeiro.repository.CondicaoPagamentoRepository;
import com.neritech.saas.financeiro.repository.TipoDocumentoFinanceiroRepository;
import com.neritech.saas.financeiro.repository.TipoDocumentoParcelaRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class TipoDocumentoFinanceiroService {
    private final TipoDocumentoFinanceiroRepository tipos;
    private final TipoDocumentoParcelaRepository parcelas;
    private final CondicaoPagamentoRepository condicoes;

    @Transactional(readOnly = true)
    public List<TipoDocumentoFinanceiroResponse> listar(Long empresaId) {
        return tipos.findByEmpresaIdOrderByDescricaoAsc(empresaId).stream().map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public List<CondicaoFiscalTipoDocumentoResponse> listarCondicoes(Long empresaId) {
        return condicoes.findByEmpresaId(empresaId, PageRequest.of(0, 500)).getContent().stream()
                .filter(c -> Boolean.TRUE.equals(c.getAtivo()))
                .map(c -> new CondicaoFiscalTipoDocumentoResponse(c.getId(), c.getNome(), true)).toList();
    }

    @Transactional(readOnly = true)
    public TipoDocumentoFinanceiroResponse buscar(Long empresaId, Long id) {
        return resposta(obter(empresaId, id));
    }

    @Transactional
    public TipoDocumentoFinanceiroResponse criar(Long empresaId, Long usuarioId, TipoDocumentoFinanceiroRequest request) {
        validar(request, empresaId, null);
        TipoDocumentoFinanceiro entity = new TipoDocumentoFinanceiro();
        entity.setEmpresaId(empresaId);
        entity.setCriadoPor(usuarioId);
        aplicar(entity, request, empresaId);
        return resposta(tipos.save(entity));
    }

    @Transactional
    public TipoDocumentoFinanceiroResponse atualizar(Long empresaId, Long id, TipoDocumentoFinanceiroRequest request) {
        TipoDocumentoFinanceiro entity = obter(empresaId, id);
        validar(request, empresaId, id);
        aplicar(entity, request, empresaId);
        return resposta(tipos.save(entity));
    }

    @Transactional
    public void excluir(Long empresaId, Long id) {
        tipos.delete(obter(empresaId, id));
    }

    @Transactional
    public TipoDocumentoParcelaResponse criarParcela(Long empresaId, Long id, TipoDocumentoParcelaRequest request) {
        TipoDocumentoFinanceiro tipo = obter(empresaId, id);
        if (!tipo.isGeraFinanceiro()) throw new IllegalArgumentException("Ative a geração financeira para configurar parcelas.");
        boolean repetida = parcelas.findByTipoDocumento_IdOrderByNumeroParcelasAsc(id).stream()
                .anyMatch(p -> p.getNumeroParcelas().equals(request.numeroParcelas()));
        if (repetida) throw new IllegalArgumentException("Já existe uma regra para essa quantidade de parcelas.");
        BigDecimal total = parcelas.findByTipoDocumento_IdOrderByNumeroParcelasAsc(id).stream()
                .map(TipoDocumentoParcela::getPercentual).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (total.add(request.percentual()).compareTo(new BigDecimal("100")) > 0)
            throw new IllegalArgumentException("A soma dos percentuais das parcelas não pode ultrapassar 100%.");
        TipoDocumentoParcela parcela = new TipoDocumentoParcela();
        parcela.setTipoDocumento(tipo);
        parcela.setNumeroParcelas(request.numeroParcelas());
        parcela.setPercentual(request.percentual());
        TipoDocumentoParcela salva = parcelas.save(parcela);
        return new TipoDocumentoParcelaResponse(salva.getId(), salva.getNumeroParcelas(), salva.getPercentual());
    }

    @Transactional
    public void excluirParcela(Long empresaId, Long id, Long parcelaId) {
        obter(empresaId, id);
        parcelas.deleteByIdAndTipoDocumento_Id(parcelaId, id);
    }

    private void validar(TipoDocumentoFinanceiroRequest request, Long empresaId, Long id) {
        boolean duplicada = id == null
                ? tipos.existsByEmpresaIdAndSiglaIgnoreCase(empresaId, request.sigla().trim())
                : tipos.existsByEmpresaIdAndSiglaIgnoreCaseAndIdNot(empresaId, request.sigla().trim(), id);
        if (duplicada) throw new IllegalArgumentException("Já existe um tipo de documento com esta sigla.");
        if (request.geraFinanceiro() && request.condicaoPagamentoFiscalId() == null)
            throw new IllegalArgumentException("Selecione a condição de pagamento fiscal para gerar financeiro.");
        if (request.condicaoPagamentoFiscalId() != null) {
            CondicaoPagamento condicao = condicoes.findByIdAndEmpresaId(request.condicaoPagamentoFiscalId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Condição de pagamento fiscal não encontrada para esta empresa."));
            if (!Boolean.TRUE.equals(condicao.getAtivo())) throw new IllegalArgumentException("A condição de pagamento fiscal está inativa.");
        }
    }

    private void aplicar(TipoDocumentoFinanceiro entity, TipoDocumentoFinanceiroRequest request, Long empresaId) {
        entity.setSigla(request.sigla().trim());
        entity.setDescricao(request.descricao().trim());
        entity.setGeraFinanceiro(request.geraFinanceiro());
        entity.setCredenciamento(request.credenciamento());
        entity.setCondicaoPagamentoFiscal(request.condicaoPagamentoFiscalId() == null ? null : condicoes.findByIdAndEmpresaId(request.condicaoPagamentoFiscalId(), empresaId).orElseThrow());
        entity.setDocumentoFiscal(request.documentoFiscal());
        entity.setLiquidarAVista(request.liquidarAVista());
        entity.setAplicarTaxaFixa(request.aplicarTaxaFixa());
        entity.setIncluirContaBancaria(request.incluirContaBancaria());
        entity.setIncluirPlanoContas(request.incluirPlanoContas());
        entity.setBloquearExclusaoCompra(request.bloquearExclusaoCompra());
        if (request.ativo() != null) entity.setAtivo(request.ativo());
    }

    private TipoDocumentoFinanceiro obter(Long empresaId, Long id) {
        return tipos.findByIdAndEmpresaId(id, empresaId).orElseThrow(() -> new EntityNotFoundException("Tipo de documento não encontrado."));
    }

    private TipoDocumentoFinanceiroResponse resposta(TipoDocumentoFinanceiro entity) {
        List<TipoDocumentoParcelaResponse> regras = parcelas.findByTipoDocumento_IdOrderByNumeroParcelasAsc(entity.getId()).stream()
                .map(p -> new TipoDocumentoParcelaResponse(p.getId(), p.getNumeroParcelas(), p.getPercentual())).toList();
        CondicaoPagamento condicao = entity.getCondicaoPagamentoFiscal();
        return new TipoDocumentoFinanceiroResponse(entity.getId(), entity.getEmpresaId(), entity.getSigla(), entity.getDescricao(),
                entity.isGeraFinanceiro(), entity.getCredenciamento(), condicao == null ? null : condicao.getId(), condicao == null ? null : condicao.getNome(),
                entity.isDocumentoFiscal(), entity.isLiquidarAVista(), entity.isAplicarTaxaFixa(), entity.isIncluirContaBancaria(),
                entity.isIncluirPlanoContas(), entity.isBloquearExclusaoCompra(), entity.isAtivo(), regras);
    }
}
