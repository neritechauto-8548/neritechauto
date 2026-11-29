package com.neritech.saas.ordemservico.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.service.PoliticasGeraisService;
import com.neritech.saas.ordemservico.domain.Orcamento;
import com.neritech.saas.ordemservico.domain.enums.StatusOrcamento;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import com.neritech.saas.ordemservico.dto.OrcamentoRequest;
import com.neritech.saas.ordemservico.dto.OrcamentoResponse;
import com.neritech.saas.ordemservico.mapper.OrcamentoMapper;
import com.neritech.saas.ordemservico.repository.OrcamentoRepository;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class OrcamentoService {

    private final OrcamentoRepository repository;
    private final OrdemServicoRepository ordemServicoRepository;
    private final OrcamentoMapper mapper;
    private final PoliticasGeraisService politicasEmpresa;

    public OrcamentoService(OrcamentoRepository repository, OrdemServicoRepository ordemServicoRepository,
            OrcamentoMapper mapper, PoliticasGeraisService politicasEmpresa) {
        this.repository = repository;
        this.ordemServicoRepository = ordemServicoRepository;
        this.mapper = mapper;
        this.politicasEmpresa = politicasEmpresa;
    }

    public OrcamentoResponse create(OrcamentoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        var ordem = ordemServicoRepository.findByIdAndEmpresaId(request.ordemServicoId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Ordem de servico nao encontrada"));
        validarTipoOrcamento(ordem.getTipoOS());
        if (request.numeroOrcamento() != null
                && repository.existsByNumeroOrcamentoAndOrdemServicoEmpresaId(request.numeroOrcamento(), empresaId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Numero de orcamento ja existe nesta empresa");
        }

        Orcamento entity = mapper.toEntity(request);
        entity.setOrdemServico(ordem);
        if (request.prazoValidadeDias() == null && request.dataVencimento() == null) {
            entity.setPrazoValidadeDias(politicasEmpresa.prazoPadraoOrcamentoDias());
        }
        if (entity.getStatus() == null) {
            entity.setStatus(StatusOrcamento.RASCUNHO);
        }
        Orcamento saved = repository.save(entity);
        if (saved.getNumeroOrcamento() == null || saved.getNumeroOrcamento().isBlank()) {
            // A chave gerada pelo banco fornece um número único sem sequência concorrente em memória.
            saved.setNumeroOrcamento("ORC-" + String.format("%06d", saved.getId()));
            saved = repository.save(saved);
        }
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public OrcamentoResponse findById(Long id) {
        return mapper.toResponse(findOwned(id));
    }

    @Transactional(readOnly = true)
    public List<OrcamentoResponse> findByOrdemServicoId(Long ordemServicoId) {
        Long empresaId = TenantAccess.requireCurrent();
        ordemServicoRepository.findByIdAndEmpresaId(ordemServicoId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Ordem de servico nao encontrada"));
        return repository.findByOrdemServicoIdAndOrdemServicoEmpresaId(ordemServicoId, empresaId)
                .stream().map(mapper::toResponse).toList();
    }

    public OrcamentoResponse update(Long id, OrcamentoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        Orcamento entity = findOwned(id);
        var ordem = ordemServicoRepository.findByIdAndEmpresaId(request.ordemServicoId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Ordem de servico nao encontrada"));
        validarTipoOrcamento(ordem.getTipoOS());
        mapper.updateEntityFromRequest(request, entity);
        entity.setOrdemServico(ordem);
        return mapper.toResponse(repository.save(entity));
    }

    public void delete(Long id) {
        Orcamento entity = findOwned(id);
        if (entity.getStatus() != StatusOrcamento.RASCUNHO) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Somente orcamentos em rascunho podem ser excluidos; preserve os enviados e aprovados.");
        }
        repository.delete(entity);
    }

    private Orcamento findOwned(Long id) {
        return repository.findByIdAndOrdemServicoEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Orcamento nao encontrado"));
    }

    private void validarTipoOrcamento(TipoOS tipoOS) {
        if (tipoOS != TipoOS.ORCAMENTO) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "A ordem vinculada nao e do tipo orcamento");
        }
    }
}
