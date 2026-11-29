package com.neritech.saas.integracao.service;

import com.neritech.saas.common.tenancy.TenantAccess;

import com.neritech.saas.integracao.domain.IntegracaoAtiva;
import com.neritech.saas.integracao.domain.TokenApi;
import com.neritech.saas.integracao.dto.TokenApiRequest;
import com.neritech.saas.integracao.dto.TokenApiResponse;
import com.neritech.saas.integracao.mapper.TokenApiMapper;
import com.neritech.saas.integracao.repository.IntegracaoAtivaRepository;
import com.neritech.saas.integracao.repository.TokenApiRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.HexFormat;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TokenApiService {

    private final TokenApiRepository repository;
    private final IntegracaoAtivaRepository integracaoAtivaRepository;
    private final TokenApiMapper mapper;

    @Transactional(readOnly = true)
    public List<TokenApiResponse> findAll() {
        return repository.findAllByEmpresaId(TenantAccess.requireCurrent()).stream()
                .map(mapper::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public TokenApiResponse findById(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Token API nÃ£o encontrado com id: " + id));
    }

    @Transactional
    public TokenApiResponse create(TokenApiRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        String tokenHash = calcularHash(request.token());
        if (repository.existsByEmpresaIdAndToken(empresaId, tokenHash)) {
            throw new IllegalArgumentException("JÃ¡ existe um token com este valor.");
        }

        TokenApi entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setToken(tokenHash);

        if (request.integracaoId() != null) {
            IntegracaoAtiva integracao = integracaoAtivaRepository.findByIdAndEmpresaId(request.integracaoId(), TenantAccess.requireCurrent())
                    .orElseThrow(() -> new EntityNotFoundException("IntegraÃ§Ã£o nÃ£o encontrada"));
            entity.setIntegracao(integracao);
        }

        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public TokenApiResponse update(Long id, TokenApiRequest request) {
        TokenApi entity = repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Token API nÃ£o encontrado com id: " + id));

        mapper.updateEntityFromRequest(request, entity);
        entity.setToken(calcularHash(request.token()));

        if (request.integracaoId() != null) {
            IntegracaoAtiva integracao = integracaoAtivaRepository.findByIdAndEmpresaId(request.integracaoId(), TenantAccess.requireCurrent())
                    .orElseThrow(() -> new EntityNotFoundException("IntegraÃ§Ã£o nÃ£o encontrada"));
            entity.setIntegracao(integracao);
        }

        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public void delete(Long id) {
        if (repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent()).isEmpty()) {
            throw new EntityNotFoundException("Token API nÃ£o encontrado com id: " + id);
        }
        repository.deleteById(id);
    }

    private static String calcularHash(String token) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException falha) {
            throw new IllegalStateException("SHA-256 indisponível", falha);
        }
    }
}
