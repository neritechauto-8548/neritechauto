package com.neritech.saas.fiscal.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.fiscal.domain.CertificadoDigital;
import com.neritech.saas.fiscal.domain.ConfiguracaoNfe;
import com.neritech.saas.fiscal.dto.ConfiguracaoNfeRequest;
import com.neritech.saas.fiscal.dto.ConfiguracaoNfeResponse;
import com.neritech.saas.fiscal.mapper.ConfiguracaoNfeMapper;
import com.neritech.saas.fiscal.repository.CertificadoDigitalRepository;
import com.neritech.saas.fiscal.repository.ConfiguracaoNfeRepository;
import jakarta.persistence.EntityNotFoundException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ConfiguracaoNfeService {
    private final ConfiguracaoNfeRepository repository;
    private final CertificadoDigitalRepository certificados;
    private final ConfiguracaoNfeMapper mapper;

    @Transactional(readOnly = true)
    public List<ConfiguracaoNfeResponse> findAll() {
        return repository.findAllByEmpresaId(TenantAccess.requireCurrent()).stream()
                .map(mapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public ConfiguracaoNfeResponse findById(Long id) {
        return mapper.toResponse(configuracaoDaEmpresa(id, TenantAccess.requireCurrent()));
    }

    @Transactional
    public ConfiguracaoNfeResponse create(ConfiguracaoNfeRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        validarAmbiente(request, empresaId, null);
        ConfiguracaoNfe entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setCertificadoDigital(certificadoDaEmpresa(request.certificadoDigitalId(), empresaId));
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public ConfiguracaoNfeResponse update(Long id, ConfiguracaoNfeRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        ConfiguracaoNfe entity = configuracaoDaEmpresa(id, empresaId);
        validarAmbiente(request, empresaId, id);
        mapper.updateEntityFromRequest(request, entity);
        entity.setCertificadoDigital(certificadoDaEmpresa(request.certificadoDigitalId(), empresaId));
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(configuracaoDaEmpresa(id, TenantAccess.requireCurrent()));
    }

    private ConfiguracaoNfe configuracaoDaEmpresa(Long id, Long empresaId) {
        return repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Configuração NF-e não encontrada."));
    }

    private CertificadoDigital certificadoDaEmpresa(Long id, Long empresaId) {
        if (id == null) {
            return null;
        }
        return certificados.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Certificado digital não encontrado."));
    }

    private void validarAmbiente(ConfiguracaoNfeRequest pedido, Long empresaId, Long id) {
        if (repository.findByEmpresaIdAndAmbiente(empresaId, pedido.ambiente())
                .filter(configuracao -> !configuracao.getId().equals(id)).isPresent()) {
            throw new IllegalArgumentException("Já existe uma configuração para este ambiente.");
        }
    }
}
