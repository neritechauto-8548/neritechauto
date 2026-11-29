package com.neritech.saas.rh.service;

import com.neritech.saas.rh.domain.Comissao;
import com.neritech.saas.rh.dto.*;
import com.neritech.saas.rh.mapper.ComissaoMapper;
import com.neritech.saas.rh.repository.ComissaoRepository;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.financeiro.domain.enums.StatusPagamento;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ComissaoService {
    private final ComissaoRepository repository;
    private final ComissaoMapper mapper;
    private final FuncionarioRepository funcionarios;

    public Page<ComissaoResponse> findAll(Long empresaId, Pageable pageable) {
        return repository.findByEmpresaId(TenantAccess.require(empresaId), pageable).map(mapper::toResponse);
    }

    public ComissaoResponse findById(Long id) {
        return mapper.toResponse(buscar(id));
    }

    @Transactional
    public ComissaoResponse create(ComissaoRequest request) {
        validarFuncionario(request);
        exigirPendente(request.statusPagamento(), request.dataPagamento());
        return mapper.toResponse(repository.save(mapper.toEntity(request)));
    }

    @Transactional
    public ComissaoResponse update(Long id, ComissaoRequest request) {
        validarFuncionario(request);
        Comissao entity = buscar(id);
        exigirPendente(entity.getStatusPagamento(), entity.getDataPagamento());
        exigirPendente(request.statusPagamento(), request.dataPagamento());
        mapper.updateEntity(request, entity);
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public void delete(Long id) {
        Comissao entity = buscar(id);
        exigirPendente(entity.getStatusPagamento(), entity.getDataPagamento());
        repository.delete(entity);
    }

    private Comissao buscar(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Comissão não encontrada"));
    }

    private void validarFuncionario(ComissaoRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        funcionarios.findByIdAndEmpresaId(request.funcionarioId(), empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Funcionário não encontrado"));
    }

    private void exigirPendente(StatusPagamento status, java.time.LocalDate dataPagamento) {
        if (dataPagamento != null || status != null && status != StatusPagamento.PENDENTE) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
                    "Use o fluxo do Financeiro para alterações de pagamento de comissão");
        }
    }
}
