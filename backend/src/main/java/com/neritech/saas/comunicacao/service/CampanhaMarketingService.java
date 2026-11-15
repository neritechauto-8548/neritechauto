package com.neritech.saas.comunicacao.service;

import com.neritech.saas.comunicacao.domain.CampanhaMarketing;
import com.neritech.saas.comunicacao.dto.CampanhaMarketingRequest;
import com.neritech.saas.comunicacao.dto.CampanhaMarketingResponse;
import com.neritech.saas.comunicacao.mapper.CampanhaMarketingMapper;
import com.neritech.saas.comunicacao.repository.CampanhaMarketingRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class CampanhaMarketingService {

    private final CampanhaMarketingRepository repository;
    private final CampanhaMarketingMapper mapper;

    @Transactional(readOnly = true)
    public Page<CampanhaMarketingResponse> findAll(Long empresaId, Pageable pageable) {
        long tenant = TenantAccess.require(empresaId);
        return repository.findByEmpresaId(tenant, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public CampanhaMarketingResponse findById(Long id) {
        long tenant = TenantAccess.requireCurrent();
        return repository.findByIdAndEmpresaId(id, tenant)
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Campanha nÃ£o encontrada com id: " + id));
    }

    public CampanhaMarketingResponse create(CampanhaMarketingRequest request) {
        TenantAccess.require(request.empresaId());
        CampanhaMarketing entity = mapper.toEntity(request);
        CampanhaMarketing savedEntity = repository.save(entity);
        return mapper.toResponse(savedEntity);
    }

    public CampanhaMarketingResponse update(Long id, CampanhaMarketingRequest request) {
        long tenant = TenantAccess.require(request.empresaId());
        CampanhaMarketing entity = repository.findByIdAndEmpresaId(id, tenant)
                .orElseThrow(() -> new EntityNotFoundException("Campanha nÃ£o encontrada com id: " + id));

        mapper.updateEntity(request, entity);
        CampanhaMarketing updatedEntity = repository.save(entity);
        return mapper.toResponse(updatedEntity);
    }

    public void delete(Long id) {
        CampanhaMarketing entity = repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Campanha nÃ£o encontrada com id: " + id));
        repository.delete(entity);
    }
}
