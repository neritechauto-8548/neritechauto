package com.neritech.saas.ordemservico.service;

import com.neritech.saas.ordemservico.domain.Checklist;
import com.neritech.saas.ordemservico.dto.ChecklistRequest;
import com.neritech.saas.ordemservico.dto.ChecklistResponse;
import com.neritech.saas.ordemservico.mapper.ChecklistMapper;
import com.neritech.saas.ordemservico.repository.ChecklistRepository;
import com.neritech.saas.ordemservico.repository.ItChecklistRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ChecklistService {

    private final ChecklistRepository repository;
    private final ItChecklistRepository itChecklistRepository;
    private final ChecklistMapper mapper;

    public ChecklistService(ChecklistRepository repository, ItChecklistRepository itChecklistRepository, ChecklistMapper mapper) {
        this.repository = repository;
        this.itChecklistRepository = itChecklistRepository;
        this.mapper = mapper;
    }

    public ChecklistResponse create(ChecklistRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        validarChecklist(empresaId, null, request);
        Checklist entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        Checklist saved = repository.save(entity);
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public ChecklistResponse findById(Long id) {
        Checklist entity = repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Checklist não encontrado com ID: " + id));
        return mapper.toResponse(entity);
    }

    @Transactional(readOnly = true)
    public Page<ChecklistResponse> findAll(Long empresaId, Pageable pageable) {
        Long tenant = empresaId == null ? TenantAccess.requireCurrent() : TenantAccess.require(empresaId);
        return repository.findByEmpresaId(tenant, pageable).map(mapper::toResponse);
    }

    public ChecklistResponse update(Long id, ChecklistRequest request) {
        Long empresa = TenantAccess.require(request.empresaId());
        Checklist entity = repository.findByIdAndEmpresaId(id, empresa)
                .orElseThrow(() -> new EntityNotFoundException("Checklist não encontrado com ID: " + id));
        validarChecklist(empresa, id, request);
        mapper.updateEntityFromRequest(request, entity);
        entity.setEmpresaId(empresa);
        Checklist updated = repository.save(entity);
        return mapper.toResponse(updated);
    }

    private void validarChecklist(Long empresaId, Long id, ChecklistRequest request) {
        if (request.dsChecklist() == null || request.dsChecklist().trim().isEmpty()) {
            throw new com.neritech.saas.common.exception.BusinessException("O título do checklist é obrigatório.");
        }
        if (request.dsChecklist().trim().length() < 2) {
            throw new com.neritech.saas.common.exception.BusinessException("O título do checklist deve ter pelo menos 2 caracteres.");
        }
        if (empresaId == null) {
            throw new com.neritech.saas.common.exception.BusinessException("O ID da empresa é obrigatório.");
        }

        boolean duplicado = id == null
                ? repository.existsByEmpresaIdAndDsChecklistIgnoreCase(empresaId, request.dsChecklist().trim())
                : repository.existsByEmpresaIdAndDsChecklistIgnoreCaseAndIdNot(empresaId, request.dsChecklist().trim(), id);
        if (duplicado) {
            throw new com.neritech.saas.common.exception.BusinessException("Já existe um checklist cadastrado com esta descrição.");
        }
    }

    public void delete(Long id) {
        Long empresa = TenantAccess.requireCurrent();
        if (!repository.findByIdAndEmpresaId(id, empresa).isPresent()) {
            throw new EntityNotFoundException("Checklist não encontrado com ID: " + id);
        }
        itChecklistRepository.deleteByChecklist_Id(id);
        repository.deleteById(id);
    }
}
