package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.EnderecoEmpresa;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.dto.EnderecoEmpresaRequest;
import com.neritech.saas.empresa.dto.EnderecoEmpresaResponse;
import com.neritech.saas.empresa.mapper.EnderecoEmpresaMapper;
import com.neritech.saas.empresa.repository.EnderecoEmpresaRepository;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import jakarta.persistence.EntityNotFoundException;
import com.neritech.saas.common.exception.BusinessException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@Transactional
public class EnderecoEmpresaService {

    private final EnderecoEmpresaRepository repository;
    private final EmpresaRepository empresaRepository;
    private final EnderecoEmpresaMapper mapper;
    private final EmpresaAlteracaoService auditoria;

    public EnderecoEmpresaService(EnderecoEmpresaRepository repository,
            EmpresaRepository empresaRepository,
            EnderecoEmpresaMapper mapper, EmpresaAlteracaoService auditoria) {
        this.repository = repository;
        this.empresaRepository = empresaRepository;
        this.mapper = mapper;
        this.auditoria = auditoria;
    }

    public EnderecoEmpresaResponse create(EnderecoEmpresaRequest request) {
        request = validarEndereco(request);
        Long empresaId = request.empresaId();
        TenantAccess.require(empresaId);
        Empresa empresa = empresaRepository.findById(empresaId)
                .orElseThrow(
                        () -> new EntityNotFoundException("Empresa nÃ£o encontrada com ID: " + empresaId));

        EnderecoEmpresa endereco = mapper.toEntity(request);
        endereco.setEmpresa(empresa);

        EnderecoEmpresa saved = repository.saveAndFlush(endereco);
        auditoria.registrar(request.empresaId(), "enderecos_empresa", saved.getId(),
                saved.getVersao(), Map.of(), camposAuditaveis(saved));
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public EnderecoEmpresaResponse findById(Long id) {
        EnderecoEmpresa endereco = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("EndereÃ§o nÃ£o encontrado com ID: " + id));
        TenantAccess.require(endereco.getEmpresa().getId());
        return mapper.toResponse(endereco);
    }

    @Transactional(readOnly = true)
    public Page<EnderecoEmpresaResponse> findAll(Pageable pageable) {
        Long empresaId = TenantAccess.requireCurrent();
        var all = repository.findByEmpresaId(empresaId).stream().map(mapper::toResponse).toList();
        long start = Math.min(pageable.getOffset(), all.size());
        long end = Math.min(start + pageable.getPageSize(), all.size());
        return new org.springframework.data.domain.PageImpl<>(all.subList((int) start, (int) end), pageable, all.size());
    }

    @Transactional(readOnly = true)
    public List<EnderecoEmpresaResponse> findByEmpresaId(Long empresaId) {
        TenantAccess.require(empresaId);
        return repository.findByEmpresaId(empresaId).stream()
                .map(mapper::toResponse)
                .toList();
    }

    public EnderecoEmpresaResponse update(Long id, EnderecoEmpresaRequest request) {
        request = validarEndereco(request);
        TenantAccess.require(request.empresaId());
        EnderecoEmpresa endereco = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("EndereÃ§o nÃ£o encontrado com ID: " + id));

        TenantAccess.require(endereco.getEmpresa().getId());
        if (!endereco.getEmpresa().getId().equals(request.empresaId())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "O endereço não pode ser transferido para outra empresa.");
        }
        if (request.versao() == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "A versão do endereço é obrigatória para atualização.");
        }
        if (!request.versao().equals(endereco.getVersao())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "O endereço foi alterado. Recarregue os dados antes de salvar.");
        }

        Map<String, Object> antes = camposAuditaveis(endereco);
        mapper.updateEntityFromRequest(request, endereco);
        EnderecoEmpresa updated = repository.saveAndFlush(endereco);
        auditoria.registrar(request.empresaId(), "enderecos_empresa", updated.getId(),
                updated.getVersao(), antes, camposAuditaveis(updated));
        return mapper.toResponse(updated);
    }

    private static Map<String, Object> camposAuditaveis(EnderecoEmpresa e) {
        Map<String, Object> campos = new LinkedHashMap<>();
        campos.put("cep", e.getCep());
        campos.put("logradouro", e.getLogradouro());
        campos.put("numero", e.getNumero());
        campos.put("complemento", e.getComplemento());
        campos.put("bairro", e.getBairro());
        campos.put("cidade", e.getCidade());
        campos.put("estado", e.getEstado());
        return campos;
    }

    private static EnderecoEmpresaRequest validarEndereco(EnderecoEmpresaRequest request) {
        if (request == null) throw new BusinessException("Informe os dados do endereço.");
        validarObrigatorio(request.logradouro(), 255, "Logradouro");
        validarObrigatorio(request.numero(), 20, "Número");
        validarOpcional(request.complemento(), 100, "Complemento");
        validarObrigatorio(request.bairro(), 100, "Bairro");
        validarObrigatorio(request.cidade(), 100, "Cidade");
        validarOpcional(request.pais(), 50, "País");
        if (request.cep() == null || !request.cep().matches("\\d{8}")) {
            throw new BusinessException("O CEP deve conter oito dígitos.");
        }
        if (request.estado() == null || !java.util.Set.of("AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES",
                "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO",
                "RR", "SC", "SP", "SE", "TO").contains(request.estado())) {
            throw new BusinessException("Informe uma sigla de UF brasileira válida.");
        }
        return request;
    }

    private static void validarObrigatorio(String valor, int maximo, String campo) {
        if (valor == null || valor.isBlank()) throw new BusinessException(campo + " é obrigatório.");
        if (valor.trim().length() > maximo) throw new BusinessException(campo + " excede o limite de " + maximo + " caracteres.");
    }

    private static void validarOpcional(String valor, int maximo, String campo) {
        if (valor != null && valor.trim().length() > maximo) {
            throw new BusinessException(campo + " excede o limite de " + maximo + " caracteres.");
        }
    }

    public void delete(Long id) {
        EnderecoEmpresa endereco = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Endereço não encontrado"));
        TenantAccess.require(endereco.getEmpresa().getId());
        repository.delete(endereco);
    }
}
