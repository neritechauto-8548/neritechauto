package com.neritech.saas.ordemservico.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.ordemservico.domain.Diagnostico;
import com.neritech.saas.ordemservico.dto.DiagnosticoRequest;
import com.neritech.saas.ordemservico.dto.DiagnosticoResponse;
import com.neritech.saas.ordemservico.mapper.DiagnosticoMapper;
import com.neritech.saas.ordemservico.repository.DiagnosticoRepository;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import com.neritech.saas.produtoServico.domain.Produto;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import com.neritech.saas.veiculo.domain.Veiculo;
import com.neritech.saas.veiculo.repository.VeiculoRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.AuditorAware;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class DiagnosticoService {
    private static final Set<String> SITUACOES_PECAS = Set.of("OK", "REPARAR", "SUBSTITUIR");

    private final DiagnosticoRepository repository;
    private final OrdemServicoRepository ordemServicoRepository;
    private final VeiculoRepository veiculoRepository;
    private final ProdutoRepository produtoRepository;
    private final DiagnosticoMapper mapper;
    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbc;
    private final AuditorAware<Long> auditorAware;

    public DiagnosticoService(DiagnosticoRepository repository, OrdemServicoRepository ordemServicoRepository,
                              VeiculoRepository veiculoRepository, ProdutoRepository produtoRepository,
                              DiagnosticoMapper mapper, ObjectMapper objectMapper,
                              JdbcTemplate jdbc, AuditorAware<Long> auditorAware) {
        this.repository = repository;
        this.ordemServicoRepository = ordemServicoRepository;
        this.veiculoRepository = veiculoRepository;
        this.produtoRepository = produtoRepository;
        this.mapper = mapper;
        this.objectMapper = objectMapper;
        this.jdbc = jdbc;
        this.auditorAware = auditorAware;
    }

    public DiagnosticoResponse create(DiagnosticoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        String pecasValidadas = validarPecas(request.pecasNecessarias(), empresaId);
        Diagnostico entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setPecasNecessarias(pecasValidadas);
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
        String pecasValidadas = request.pecasNecessarias() == null
                ? null : validarPecas(request.pecasNecessarias(), empresaId);
        Diagnostico entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Diagnostico nao encontrado."));
        boolean publicada = Boolean.TRUE.equals(entity.getPortalPublicado());
        mapper.updateEntityFromRequest(request, entity);
        if (pecasValidadas != null) entity.setPecasNecessarias(pecasValidadas);
        if (request.veiculoId() != null) {
            Veiculo veiculo = veiculoRepository.findByIdAndEmpresaId(request.veiculoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Veiculo nao encontrado nesta empresa."));
            entity.setVeiculoId(veiculo.getId());
            entity.setClienteId(veiculo.getCliente().getId());
        }
        if (publicada) {
            Long ator = auditorAware.getCurrentAuditor().orElseThrow(() ->
                    new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário autenticado não identificado para auditoria."));
            entity.setPortalPublicado(false);
            entity.setPortalPublicadoEm(null);
            entity.setPortalPublicadoPor(null);
            jdbc.update("""
                    insert into public.diagnosticos_portal_auditoria (empresa_id, diagnostico_id, ator_id, acao)
                    values (?, ?, ?, 'REVOGADO_POR_EDICAO')
                    """, empresaId, entity.getId(), ator);
        }
        return mapper.toResponse(repository.save(entity));
    }

    public DiagnosticoResponse atualizarPublicacaoPortal(Long id, boolean publicar) {
        Long empresaId = TenantAccess.requireCurrent();
        Diagnostico entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Diagnostico nao encontrado."));
        boolean publicada = Boolean.TRUE.equals(entity.getPortalPublicado());
        if (publicar == publicada) return mapper.toResponse(entity);

        Long ator = auditorAware.getCurrentAuditor().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário autenticado não identificado para auditoria."));
        if (publicar) {
            if (entity.getOrdemServico() == null || entity.getVeiculoId() == null || entity.getClienteId() == null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Vincule o diagnóstico a uma ordem de serviço, cliente e veículo antes de publicar.");
            }
            if (entity.getProblemaIdentificado() == null || entity.getProblemaIdentificado().isBlank()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Informe o diagnóstico que será apresentado ao cliente antes de publicar.");
            }
            if (entity.getProblemaIdentificado().length() > 4000
                    || entity.getSolucaoRecomendada() != null && entity.getSolucaoRecomendada().length() > 4000
                    || entity.getComponenteEspecifico() != null && entity.getComponenteEspecifico().length() > 255) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Revise o tamanho do conteúdo que será apresentado ao cliente antes de publicar.");
            }
            entity.setPortalPublicado(true);
            entity.setPortalPublicadoEm(LocalDateTime.now());
            entity.setPortalPublicadoPor(ator);
        } else {
            entity.setPortalPublicado(false);
            entity.setPortalPublicadoEm(null);
            entity.setPortalPublicadoPor(null);
        }
        Diagnostico salvo = repository.save(entity);
        jdbc.update("""
                insert into public.diagnosticos_portal_auditoria (empresa_id, diagnostico_id, ator_id, acao)
                values (?, ?, ?, ?)
                """, empresaId, salvo.getId(), ator, publicar ? "PUBLICADO" : "REVOGADO");
        return mapper.toResponse(salvo);
    }

    public void delete(Long id) {
        Diagnostico entity = repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Diagnostico nao encontrado."));
        if (entity.getOrdemServico() != null) {
            throw new BusinessException("Este diagnostico esta vinculado a uma ordem de servico e deve ser preservado no historico.");
        }
        repository.delete(entity);
    }

    private String validarPecas(String json, Long empresaId) {
        if (json == null) return null;

        final List<PecaDiagnostico> solicitadas;
        try {
            solicitadas = objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            throw new BusinessException("A lista de peças do diagnóstico é inválida.", ex);
        }
        if (solicitadas == null) {
            throw new BusinessException("A lista de peças do diagnóstico é inválida.");
        }

        Set<Long> ids = new HashSet<>();
        List<PecaDiagnostico> normalizadas = new ArrayList<>(solicitadas.size());
        for (PecaDiagnostico solicitada : solicitadas) {
            if (solicitada == null || solicitada.id() == null || solicitada.id() <= 0
                    || solicitada.situacao() == null
                    || !SITUACOES_PECAS.contains(solicitada.situacao())
                    || !ids.add(solicitada.id())) {
                throw new BusinessException("A lista de peças do diagnóstico contém um item inválido.");
            }

            Produto produto = produtoRepository.findByIdAndEmpresaId(solicitada.id(), empresaId)
                    .filter(item -> Boolean.TRUE.equals(item.getAtivo())
                            && Boolean.TRUE.equals(item.getDisponivelDiagnostico())
                            && "PECA".equalsIgnoreCase(item.getTipoProduto()))
                    .orElseThrow(() -> new BusinessException(
                            "Uma das peças não está disponível para diagnóstico nesta empresa."));
            normalizadas.add(new PecaDiagnostico(produto.getId(), produto.getNome(), solicitada.situacao()));
        }

        try {
            return objectMapper.writeValueAsString(normalizadas);
        } catch (JsonProcessingException ex) {
            throw new BusinessException("Não foi possível validar as peças do diagnóstico.", ex);
        }
    }

    private record PecaDiagnostico(Long id, String descricao, String situacao) {}
}
