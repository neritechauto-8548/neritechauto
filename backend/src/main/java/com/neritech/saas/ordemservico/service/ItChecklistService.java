package com.neritech.saas.ordemservico.service;

import com.neritech.saas.ordemservico.domain.Checklist;
import com.neritech.saas.ordemservico.domain.ItChecklist;
import com.neritech.saas.ordemservico.dto.ItChecklistRequest;
import com.neritech.saas.ordemservico.dto.ItChecklistResponse;
import com.neritech.saas.ordemservico.mapper.ItChecklistMapper;
import com.neritech.saas.ordemservico.repository.ChecklistRepository;
import com.neritech.saas.ordemservico.repository.ItChecklistRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import com.neritech.saas.produtoServico.repository.ServicoRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service("ordemServicoItChecklistService")
@Transactional
public class ItChecklistService {

    private final ItChecklistRepository repository;
    private final ChecklistRepository checklistRepository;
    private final ItChecklistMapper mapper;
    private final ProdutoRepository produtoRepository;
    private final ServicoRepository servicoRepository;

    @Autowired
    public ItChecklistService(ItChecklistRepository repository,
                              ChecklistRepository checklistRepository,
                              ItChecklistMapper mapper,
                              ProdutoRepository produtoRepository,
                              ServicoRepository servicoRepository) {
        this.repository = repository;
        this.checklistRepository = checklistRepository;
        this.mapper = mapper;
        this.produtoRepository = produtoRepository;
        this.servicoRepository = servicoRepository;
    }

    public ItChecklistService(ItChecklistRepository repository, ChecklistRepository checklistRepository, ItChecklistMapper mapper) {
        this(repository, checklistRepository, mapper, null, null);
    }

    public ItChecklistResponse create(ItChecklistRequest request) {
        Long empresa = TenantAccess.requireCurrent();
        validarItChecklist(null, request);
        Checklist checklist = checklistRepository.findByIdAndEmpresaId(request.checkListId(), empresa)
                .orElseThrow(() -> new EntityNotFoundException("Checklist não encontrado com ID: " + request.checkListId()));
        validarVinculos(request, empresa);
        ItChecklist entity = mapper.toEntity(request);
        entity.setChecklist(checklist);
        entity.setPrioridade(prioridade(request.prioridade()));
        ItChecklist saved = repository.save(entity);
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public ItChecklistResponse findById(Long id) {
        ItChecklist entity = repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Item de checklist não encontrado com ID: " + id));
        return mapper.toResponse(entity);
    }

    @Transactional(readOnly = true)
    public Page<ItChecklistResponse> findAll(Pageable pageable) {
        return repository.findByEmpresaId(TenantAccess.requireCurrent(), pageable).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public List<ItChecklistResponse> findByChecklistId(Long checklistId) {
        return repository.findByChecklistIdAndEmpresaId(checklistId, TenantAccess.requireCurrent()).stream()
                .map(mapper::toResponse)
                .toList();
    }

    public ItChecklistResponse update(Long id, ItChecklistRequest request) {
        validarItChecklist(id, request);
        Long empresa = TenantAccess.requireCurrent();
        ItChecklist entity = repository.findByIdAndEmpresaId(id, empresa)
                .orElseThrow(() -> new EntityNotFoundException("Item de checklist não encontrado com ID: " + id));
        validarVinculos(request, empresa);
        if (!entity.getChecklist().getId().equals(request.checkListId())) {
            Checklist checklist = checklistRepository.findByIdAndEmpresaId(request.checkListId(), empresa)
                    .orElseThrow(() -> new EntityNotFoundException("Checklist não encontrado com ID: " + request.checkListId()));
            entity.setChecklist(checklist);
        }
        String prioridadeAtual = entity.getPrioridade();
        Long produtoAtual = entity.getProdutoId();
        Long servicoAtual = entity.getServicoId();
        mapper.updateEntityFromRequest(request, entity);
        entity.setPrioridade(request.prioridade() == null ? prioridadeAtual : prioridade(request.prioridade()));
        entity.setProdutoId(request.produtoId() == null ? produtoAtual : request.produtoId());
        entity.setServicoId(request.servicoId() == null ? servicoAtual : request.servicoId());
        ItChecklist updated = repository.save(entity);
        return mapper.toResponse(updated);
    }

    private void validarItChecklist(Long id, ItChecklistRequest request) {
        if (request.dsItChecklist() == null || request.dsItChecklist().trim().isEmpty()) {
            throw new com.neritech.saas.common.exception.BusinessException("A descrição do item de checklist é obrigatória.");
        }
        if (request.dsItChecklist().trim().length() < 2) {
            throw new com.neritech.saas.common.exception.BusinessException("A descrição do item de checklist deve ter pelo menos 2 caracteres.");
        }
        if (request.checkListId() == null) {
            throw new com.neritech.saas.common.exception.BusinessException("O ID do checklist é obrigatório.");
        }

        boolean duplicado = id == null
                ? repository.existsByChecklist_IdAndDsItChecklistIgnoreCase(request.checkListId(), request.dsItChecklist().trim())
                : repository.existsByChecklist_IdAndDsItChecklistIgnoreCaseAndIdNot(request.checkListId(), request.dsItChecklist().trim(), id);
        if (duplicado) {
            throw new com.neritech.saas.common.exception.BusinessException("Já existe um item cadastrado com esta descrição neste checklist.");
        }
    }

    private String prioridade(String prioridade) {
        if (prioridade == null || prioridade.isBlank()) return "ALTA";
        String valor = prioridade.trim().toUpperCase();
        if (!java.util.Set.of("ALTA", "MEDIA", "BAIXA").contains(valor)) {
            throw new com.neritech.saas.common.exception.BusinessException("A prioridade do item deve ser alta, média ou baixa.");
        }
        return valor;
    }

    private void validarVinculos(ItChecklistRequest request, Long empresaId) {
        prioridade(request.prioridade());
        if (request.produtoId() != null && (produtoRepository == null || produtoRepository.findByIdAndEmpresaId(request.produtoId(), empresaId).isEmpty())) {
            throw new com.neritech.saas.common.exception.BusinessException("A peça selecionada não pertence à empresa autenticada.");
        }
        if (request.servicoId() != null && (servicoRepository == null || servicoRepository.findByIdAndEmpresaId(request.servicoId(), empresaId).isEmpty())) {
            throw new com.neritech.saas.common.exception.BusinessException("O serviço selecionado não pertence à empresa autenticada.");
        }
    }

    public void delete(Long id) {
        Long empresa = TenantAccess.requireCurrent();
        if (repository.findByIdAndEmpresaId(id, empresa).isEmpty()) {
            throw new EntityNotFoundException("Item de checklist não encontrado com ID: " + id);
        }
        repository.deleteById(id);
    }
}
