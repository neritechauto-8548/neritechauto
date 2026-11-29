package com.neritech.saas.fiscal.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.configuracoes.ConfiguracoesSegurasService;
import com.neritech.saas.fiscal.domain.CertificadoDigital;
import com.neritech.saas.fiscal.dto.CertificadoDigitalRequest;
import com.neritech.saas.fiscal.dto.CertificadoDigitalResponse;
import com.neritech.saas.fiscal.mapper.CertificadoDigitalMapper;
import com.neritech.saas.fiscal.repository.CertificadoDigitalRepository;
import jakarta.persistence.EntityNotFoundException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CertificadoDigitalService {
    private final CertificadoDigitalRepository repository;
    private final CertificadoDigitalMapper mapper;
    private final ConfiguracoesSegurasService configuracoes;

    @Transactional(readOnly = true)
    public List<CertificadoDigitalResponse> findAll() {
        return repository.findAllByEmpresaId(TenantAccess.requireCurrent()).stream()
                .map(mapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public CertificadoDigitalResponse findById(Long id) {
        return mapper.toResponse(certificadoDaEmpresa(id));
    }

    @Transactional
    public CertificadoDigitalResponse create(CertificadoDigitalRequest request) {
        Long id = configuracoes.salvarCertificado(null, request.nomeArquivo(), null,
                request.senha(), request.arquivo(), request.ativo());
        return mapper.toResponse(certificadoDaEmpresa(id));
    }

    @Transactional
    public CertificadoDigitalResponse update(Long id, CertificadoDigitalRequest request) {
        configuracoes.salvarCertificado(id, request.nomeArquivo(), null,
                request.senha(), request.arquivo(), request.ativo());
        return mapper.toResponse(certificadoDaEmpresa(id));
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(certificadoDaEmpresa(id));
    }

    private CertificadoDigital certificadoDaEmpresa(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Certificado digital não encontrado."));
    }
}
