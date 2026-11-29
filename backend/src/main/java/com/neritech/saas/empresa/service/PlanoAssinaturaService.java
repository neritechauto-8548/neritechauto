package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.dto.PlanoAssinaturaRequest;
import com.neritech.saas.empresa.dto.PlanoAssinaturaResponse;
import com.neritech.saas.empresa.mapper.PlanoAssinaturaMapper;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class PlanoAssinaturaService {

    private final PlanoAssinaturaRepository repository;
    private final PlanoAssinaturaMapper mapper;

    public PlanoAssinaturaService(PlanoAssinaturaRepository repository, PlanoAssinaturaMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    public PlanoAssinaturaResponse create(PlanoAssinaturaRequest request) {
        PlanoAssinatura plano = mapper.toEntity(request);
        prepararConfiguracaoStripe(plano);
        PlanoAssinatura saved = repository.save(plano);
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public PlanoAssinaturaResponse findById(Long id) {
        PlanoAssinatura plano = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Plano nÃ£o encontrado com ID: " + id));
        return mapper.toResponse(plano);
    }

    @Transactional(readOnly = true)
    public Page<PlanoAssinaturaResponse> findAll(Pageable pageable) {
        return repository.findAll(pageable).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public List<PlanoAssinaturaResponse> findAtivos() {
        return repository.findByAtivoTrue().stream()
                .map(mapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PlanoAssinaturaResponse> findPublicPlans() {
        return repository.findByAtivoTrue().stream()
                .filter(p -> Integer.valueOf(1).equals(p.getNivel()) || Integer.valueOf(2).equals(p.getNivel()))
                .sorted(java.util.Comparator.comparing(PlanoAssinatura::getNivel,
                        java.util.Comparator.nullsLast(Integer::compareTo)))
                .map(mapper::toOfertaMensal)
                .toList();
    }

    public PlanoAssinaturaResponse update(Long id, PlanoAssinaturaRequest request) {
        PlanoAssinatura plano = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Plano nÃ£o encontrado com ID: " + id));

        mapper.updateEntityFromRequest(request, plano);
        prepararConfiguracaoStripe(plano);
        PlanoAssinatura updated = repository.save(plano);
        return mapper.toResponse(updated);
    }

    public void delete(Long id) {
        if (!repository.existsById(id)) {
            throw new EntityNotFoundException("Plano nÃ£o encontrado com ID: " + id);
        }
        repository.deleteById(id);
    }

    private void prepararConfiguracaoStripe(PlanoAssinatura plano) {
        if (plano.getCodigo() == null || plano.getCodigo().isBlank()) {
            String base = java.text.Normalizer.normalize(plano.getNome(), java.text.Normalizer.Form.NFD)
                    .replaceAll("\\p{M}", "").toUpperCase(java.util.Locale.ROOT)
                    .replaceAll("[^A-Z0-9]+", "_").replaceAll("^_|_$", "");
            plano.setCodigo((base.length() < 2 ? "PLANO" : base).substring(0, Math.min(50, base.length() < 2 ? 5 : base.length())));
        } else {
            plano.setCodigo(plano.getCodigo().trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (plano.getMoeda() == null || plano.getMoeda().isBlank()) plano.setMoeda("BRL");
        else plano.setMoeda(plano.getMoeda().trim().toUpperCase(java.util.Locale.ROOT));
        if (plano.getLimiteUnidades() == null) plano.setLimiteUnidades(1);
        if (plano.getNivel() == null) plano.setNivel(1);
    }
}
