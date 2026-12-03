package com.neritech.saas.estoque.service;

import com.neritech.saas.estoque.domain.Inventario;
import com.neritech.saas.estoque.domain.enums.StatusInventario;
import com.neritech.saas.estoque.dto.InventarioRequest;
import com.neritech.saas.estoque.dto.InventarioResponse;
import com.neritech.saas.estoque.mapper.InventarioMapper;
import com.neritech.saas.estoque.repository.InventarioRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventarioService {

    private final InventarioRepository repository;
    private final InventarioMapper mapper;

    public InventarioService(InventarioRepository repository, InventarioMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Transactional
    public InventarioResponse create(InventarioRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        validarPeriodo(request);
        String codigo = request.codigo().trim();
        if (repository.existsByEmpresaIdAndCodigo(empresaId, codigo)) {
            throw new IllegalArgumentException("JÃ¡ existe um inventÃ¡rio com o cÃ³digo " + request.codigo());
        }

        Inventario entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setCodigo(codigo);
        entity.setDescricao(request.descricao().trim());
        entity.setStatus(StatusInventario.PLANEJADO);
        Inventario saved = repository.save(entity);
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public InventarioResponse findById(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("InventÃ¡rio nÃ£o encontrado"));
    }

    @Transactional(readOnly = true)
    public Page<InventarioResponse> findByEmpresa(Long empresaId, String busca, Pageable pageable) {
        Long tenantId = TenantAccess.require(empresaId);
        Page<Inventario> resultado = busca == null || busca.isBlank()
                ? repository.findByEmpresaId(tenantId, pageable)
                : repository.pesquisarPorEmpresa(tenantId, busca.trim(), pageable);
        return resultado
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<InventarioResponse> findByEmpresaAndStatus(Long empresaId, StatusInventario status, Pageable pageable) {
        return repository.findByEmpresaIdAndStatus(TenantAccess.require(empresaId), status, pageable)
                .map(mapper::toResponse);
    }

    @Transactional
    public InventarioResponse update(Long id, InventarioRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        validarPeriodo(request);
        Inventario entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("InventÃ¡rio nÃ£o encontrado"));
        if (entity.getStatus() != StatusInventario.PLANEJADO) {
            throw new IllegalArgumentException("Somente inventários planejados podem ser editados");
        }

        String codigo = request.codigo().trim();
        if (!entity.getCodigo().equals(codigo) &&
                repository.existsByEmpresaIdAndCodigo(empresaId, codigo)) {
            throw new IllegalArgumentException("JÃ¡ existe um inventÃ¡rio com o cÃ³digo " + request.codigo());
        }

        mapper.updateEntityFromRequest(request, entity);
        entity.setCodigo(codigo);
        entity.setDescricao(request.descricao().trim());
        Inventario saved = repository.save(entity);
        return mapper.toResponse(saved);
    }

    @Transactional
    public void delete(Long id) {
        Inventario entity = repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("InventÃ¡rio nÃ£o encontrado"));
        if (entity.getStatus() != StatusInventario.PLANEJADO) {
            throw new IllegalArgumentException("Somente inventários planejados podem ser excluídos");
        }
        repository.delete(entity);
    }

    private void validarPeriodo(InventarioRequest request) {
        if (request.dataFim() != null && request.dataFim().isBefore(request.dataInicio())) {
            throw new IllegalArgumentException("A data final não pode ser anterior à data inicial");
        }
    }
}
