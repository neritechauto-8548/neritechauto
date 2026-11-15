package com.neritech.saas.ordemservico.service;

import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.ordemservico.domain.Diagnostico;
import com.neritech.saas.ordemservico.dto.DiagnosticoRequest;
import com.neritech.saas.ordemservico.dto.DiagnosticoResponse;
import com.neritech.saas.ordemservico.mapper.DiagnosticoMapper;
import com.neritech.saas.ordemservico.repository.DiagnosticoRepository;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import com.neritech.saas.veiculo.domain.Veiculo;
import com.neritech.saas.veiculo.repository.VeiculoRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@Transactional
public class DiagnosticoService {
    private final DiagnosticoRepository repository;
    private final OrdemServicoRepository ordemServicoRepository;
    private final VeiculoRepository veiculoRepository;
    private final DiagnosticoMapper mapper;

    public DiagnosticoService(DiagnosticoRepository repository, OrdemServicoRepository ordemServicoRepository,
                              VeiculoRepository veiculoRepository, DiagnosticoMapper mapper) {
        this.repository = repository;
        this.ordemServicoRepository = ordemServicoRepository;
        this.veiculoRepository = veiculoRepository;
        this.mapper = mapper;
    }

    public DiagnosticoResponse create(DiagnosticoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        Diagnostico entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setDataDiagnostico(LocalDateTime.now());
        entity.setDataEntrada(request.dataEntrada() == null ? LocalDateTime.now() : request.dataEntrada());
        if (request.ordemServicoId() != null) {
            var ordem = ordemServicoRepository.findByIdAndEmpresaId(request.ordemServicoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Ordem de servico nao encontrada."));
            entity.setOrdemServico(ordem);
            if (request.veiculoId() == null) entity.setVeiculoId(ordem.getVeiculoId());
            if (ordem.getClienteId() != null) entity.setClienteId(ordem.getClienteId());
        }
        if (entity.getVeiculoId() == null) throw new BusinessException("Selecione um veiculo para o diagnostico.");
        Veiculo veiculo = veiculoRepository.findByIdAndEmpresaId(entity.getVeiculoId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Veiculo nao encontrado nesta empresa."));
        entity.setClienteId(veiculo.getCliente().getId());
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional(readOnly = true)
    public DiagnosticoResponse findById(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent()).map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Diagnostico nao encontrado."));
    }

    @Transactional(readOnly = true)
    public Page<DiagnosticoResponse> listar(Pageable pageable) {
        return repository.findByEmpresaId(TenantAccess.requireCurrent(), pageable).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public java.util.List<DiagnosticoResponse> findByOrdemServicoId(Long ordemServicoId) {
        Long empresaId = TenantAccess.requireCurrent();
        ordemServicoRepository.findByIdAndEmpresaId(ordemServicoId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Ordem de servico nao encontrada."));
        return repository.findByOrdemServicoId(ordemServicoId).stream()
                .filter(d -> empresaId.equals(d.getEmpresaId())).map(mapper::toResponse).toList();
    }

    public DiagnosticoResponse update(Long id, DiagnosticoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        Diagnostico entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Diagnostico nao encontrado."));
        mapper.updateEntityFromRequest(request, entity);
        if (request.veiculoId() != null) {
            Veiculo veiculo = veiculoRepository.findByIdAndEmpresaId(request.veiculoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Veiculo nao encontrado nesta empresa."));
            entity.setVeiculoId(veiculo.getId());
            entity.setClienteId(veiculo.getCliente().getId());
        }
        return mapper.toResponse(repository.save(entity));
    }

    public void delete(Long id) {
        Diagnostico entity = repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Diagnostico nao encontrado."));
        if (entity.getOrdemServico() != null) {
            throw new BusinessException("Este diagnostico esta vinculado a uma ordem de servico e deve ser preservado no historico.");
        }
        repository.delete(entity);
    }
}
