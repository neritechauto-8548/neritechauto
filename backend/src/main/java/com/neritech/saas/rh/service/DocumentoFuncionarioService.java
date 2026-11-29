package com.neritech.saas.rh.service;

import com.neritech.saas.rh.domain.DocumentoFuncionario;
import com.neritech.saas.rh.dto.*;
import com.neritech.saas.rh.mapper.DocumentoFuncionarioMapper;
import com.neritech.saas.rh.repository.DocumentoFuncionarioRepository;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DocumentoFuncionarioService {
    private final DocumentoFuncionarioRepository repository;
    private final DocumentoFuncionarioMapper mapper;
    private final FuncionarioRepository funcionarios;

    public List<DocumentoFuncionarioResponse> findByFuncionario(Long funcionarioId) {
        exigirFuncionario(funcionarioId);
        return repository.findByFuncionarioId(funcionarioId).stream().map(mapper::toResponse).toList();
    }

    public DocumentoFuncionarioResponse findById(Long id) {
        return mapper.toResponse(buscar(id));
    }

    @Transactional
    public DocumentoFuncionarioResponse create(DocumentoFuncionarioRequest request) {
        exigirFuncionario(request.funcionarioId());
        DocumentoFuncionario documento = mapper.toEntity(request);
        normalizarNome(documento);
        return mapper.toResponse(repository.saveAndFlush(documento));
    }

    @Transactional
    public DocumentoFuncionarioResponse update(Long id, DocumentoFuncionarioRequest request) {
        DocumentoFuncionario entity = buscar(id);
        exigirFuncionario(request.funcionarioId());
        if (!entity.getFuncionarioId().equals(request.funcionarioId())) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "O funcionário do documento não pode ser alterado");
        }
        mapper.updateEntity(request, entity);
        normalizarNome(entity);
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(buscar(id));
    }

    private DocumentoFuncionario buscar(Long id) {
        return repository.buscarNaEmpresa(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Documento não encontrado"));
    }

    private void exigirFuncionario(Long id) {
        funcionarios.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Funcionário não encontrado"));
    }

    private void normalizarNome(DocumentoFuncionario documento) {
        String nome = documento.getNomeDocumento();
        documento.setNomeDocumento(nome == null || nome.isBlank()
                ? documento.getTipoDocumento().name() : nome.strip());
    }
}
