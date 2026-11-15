package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.PlanoConta;
import com.neritech.saas.financeiro.domain.enums.TipoContaContabil;
import com.neritech.saas.financeiro.dto.PlanoContaRequest;
import com.neritech.saas.financeiro.dto.PlanoContaResponse;
import com.neritech.saas.financeiro.mapper.PlanoContaMapper;
import com.neritech.saas.financeiro.repository.PlanoContaRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PlanoContaService {

    private final PlanoContaRepository repository;
    private final PlanoContaMapper mapper;

    @Transactional(readOnly = true)
    public Page<PlanoContaResponse> findAll(Long empresaId, Pageable pageable) {
        return repository.findByEmpresaId(empresaId, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public PlanoContaResponse findById(Long id, Long empresaId) {
        return repository.findByIdAndEmpresaId(id, empresaId)
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Plano de contas nÃ£o encontrado"));
    }

    @Transactional
    public PlanoContaResponse create(Long empresaId, PlanoContaRequest request) {
        validarTipoDespesa(request);
        PlanoConta entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setCriadoPor(1L); // TODO: Get from security context

        if (request.contaPaiId() != null) {
            PlanoConta pai = repository.findByIdAndEmpresaId(request.contaPaiId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Conta pai nÃ£o encontrada"));
            entity.setContaPai(pai);
        }
        if (request.tipo() == null || request.tipo().isBlank()) entity.setTipo("GERAL");
        if (request.tipoConta() != TipoContaContabil.DESPESA) entity.setTipoDespesa(null);

        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public PlanoContaResponse update(Long id, Long empresaId, PlanoContaRequest request) {
        validarTipoDespesa(request);
        PlanoConta entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Plano de contas nÃ£o encontrado"));

        mapper.updateEntityFromDTO(request, entity);

        if (request.contaPaiId() != null) {
            if (request.contaPaiId().equals(id)) throw new IllegalArgumentException("Uma conta nÃ£o pode ser pai de si mesma");
            PlanoConta pai = repository.findByIdAndEmpresaId(request.contaPaiId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Conta pai nÃ£o encontrada"));
            entity.setContaPai(pai);
        } else {
            entity.setContaPai(null);
        }

        if (request.tipo() != null) entity.setTipo(request.tipo());
        entity.setTipoDespesa(request.tipoConta() == TipoContaContabil.DESPESA ? request.tipoDespesa() : null);
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public void delete(Long id, Long empresaId) {
        PlanoConta entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Plano de contas nÃ£o encontrado"));
        if (repository.existsByContaPai_IdAndEmpresaId(id, empresaId)) {
            throw new IllegalArgumentException("NÃ£o Ã© possÃ­vel excluir uma conta que possui contas filhas");
        }
        repository.delete(entity);
    }

    private void validarTipoDespesa(PlanoContaRequest request) {
        if (request.tipoConta() == TipoContaContabil.DESPESA
                && (request.tipoDespesa() == null || request.tipoDespesa().isBlank())) {
            throw new IllegalArgumentException("Tipo de despesa é obrigatório para contas de despesa");
        }
    }
}
