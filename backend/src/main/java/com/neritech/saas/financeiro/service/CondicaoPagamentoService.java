package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.CondicaoPagamento;
import com.neritech.saas.financeiro.domain.CondicaoPagamentoParcela;
import com.neritech.saas.financeiro.dto.CondicaoPagamentoRequest;
import com.neritech.saas.financeiro.dto.CondicaoPagamentoParcelaRequest;
import com.neritech.saas.financeiro.dto.CondicaoPagamentoResponse;
import com.neritech.saas.financeiro.mapper.CondicaoPagamentoMapper;
import com.neritech.saas.financeiro.repository.CondicaoPagamentoRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.ArrayList;

@Service
@RequiredArgsConstructor
public class CondicaoPagamentoService {

    private final CondicaoPagamentoRepository repository;
    private final CondicaoPagamentoMapper mapper;

    @Transactional(readOnly = true)
    public Page<CondicaoPagamentoResponse> findAll(Long empresaId, Pageable pageable) {
        return repository.findByEmpresaId(empresaId, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public CondicaoPagamentoResponse findById(Long id, Long empresaId) {
        return repository.findByIdAndEmpresaId(id, empresaId)
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("CondiÃ§Ã£o de pagamento nÃ£o encontrada"));
    }

    @Transactional
    public CondicaoPagamentoResponse create(Long empresaId, Long usuarioId, CondicaoPagamentoRequest request) {
        CondicaoPagamento entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setCriadoPor(usuarioId);
        definirParcelas(entity, request);
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public CondicaoPagamentoResponse update(Long id, Long empresaId, CondicaoPagamentoRequest request) {
        CondicaoPagamento entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("CondiÃ§Ã£o de pagamento nÃ£o encontrada"));

        mapper.updateEntityFromDTO(request, entity);
        if (request.parcelas() != null) definirParcelas(entity, request);
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public void delete(Long id, Long empresaId) {
        CondicaoPagamento entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("CondiÃ§Ã£o de pagamento nÃ£o encontrada"));
        repository.delete(entity);
    }

    private void definirParcelas(CondicaoPagamento entity, CondicaoPagamentoRequest request) {
        var informadas = request.parcelas();
        if (informadas == null || informadas.isEmpty()) {
            entity.getParcelas().clear();
            return;
        }
        BigDecimal total = informadas.stream().map(CondicaoPagamentoParcelaRequest::percentual).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (total.compareTo(new BigDecimal("100")) != 0)
            throw new IllegalArgumentException("A soma dos percentuais das parcelas deve ser exatamente 100%.");
        entity.getParcelas().clear();
        var parcelas = new ArrayList<CondicaoPagamentoParcela>();
        for (int i = 0; i < informadas.size(); i++) {
            var requestParcela = informadas.get(i);
            var parcela = new CondicaoPagamentoParcela();
            parcela.setCondicaoPagamento(entity);
            parcela.setIntervaloDias(requestParcela.intervaloDias());
            parcela.setPercentual(requestParcela.percentual());
            parcela.setOrdem(i + 1);
            parcelas.add(parcela);
        }
        entity.getParcelas().addAll(parcelas);
        entity.setNumeroParcelas(parcelas.size());
        if (!parcelas.isEmpty()) entity.setIntervaloDias(parcelas.getFirst().getIntervaloDias());
    }
}
