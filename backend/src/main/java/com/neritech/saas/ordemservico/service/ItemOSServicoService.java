package com.neritech.saas.ordemservico.service;

import com.neritech.saas.ordemservico.domain.ItemOSServico;
import com.neritech.saas.ordemservico.dto.ItemOSServicoRequest;
import com.neritech.saas.ordemservico.dto.ItemOSServicoResponse;
import com.neritech.saas.ordemservico.mapper.ItemOSServicoMapper;
import com.neritech.saas.ordemservico.repository.ItemOSServicoRepository;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.produtoServico.domain.Servico;
import com.neritech.saas.produtoServico.repository.ServicoRepository;
import com.neritech.saas.rh.domain.enums.StatusFuncionario;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
public class ItemOSServicoService {

    private final ItemOSServicoRepository repository;
    private final OrdemServicoRepository ordemServicoRepository;
    private final ItemOSServicoMapper mapper;
    private final ServicoRepository servicoRepository;
    private final FuncionarioRepository funcionarios;
    private final IntegridadeItensOrdem integridade;

    public ItemOSServicoService(ItemOSServicoRepository repository, OrdemServicoRepository ordemServicoRepository,
            ItemOSServicoMapper mapper, ServicoRepository servicoRepository,
            FuncionarioRepository funcionarios, IntegridadeItensOrdem integridade) {
        this.repository = repository;
        this.ordemServicoRepository = ordemServicoRepository;
        this.mapper = mapper;
        this.servicoRepository = servicoRepository;
        this.funcionarios = funcionarios;
        this.integridade = integridade;
    }

    public ItemOSServicoResponse create(ItemOSServicoRequest request) {
        var ordem = integridade.bloquearParaEdicao(request.ordemServicoId());
        Servico servico = validarServicoAtivo(request.servicoId());
        validarMecanico(request.mecanicoExecutorId());
        ItemOSServico entity = mapper.toEntity(request);
        entity.setOrdemServico(ordem);
        if (servico != null && request.tempoExecucaoPrevisto() == null) {
            BigDecimal horas = servico.getTempoPrevistoHoras();
            if (ordem.getVeiculoId() != null) {
                horas = servicoRepository.buscarTempoPorVeiculo(
                        TenantAccess.requireCurrent(), servico.getId(), ordem.getVeiculoId()).orElse(horas);
            }
            if (horas != null) {
                entity.setTempoExecucaoPrevisto(horas.multiply(BigDecimal.valueOf(60))
                        .setScale(0, RoundingMode.HALF_UP).intValueExact());
            }
        }
        return concluir(entity);
    }

    @Transactional(readOnly = true)
    public ItemOSServicoResponse findById(Long id) {
        ItemOSServico entity = findOwned(id);
        return mapper.toResponse(entity);
    }

    @Transactional(readOnly = true)
    public List<ItemOSServicoResponse> findByOrdemServicoId(Long ordemServicoId) {
        ordemServicoRepository.findByIdAndEmpresaId(ordemServicoId, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Ordem de Serviço não encontrada"));
        return repository.findByOrdemServicoId(ordemServicoId).stream()
                .map(mapper::toResponse)
                .collect(Collectors.toList());
    }

    public ItemOSServicoResponse update(Long id, ItemOSServicoRequest request) {
        ItemOSServico entity = findOwned(id);
        if (!entity.getOrdemServico().getId().equals(request.ordemServicoId())) {
            throw new ResourceNotFoundException("Ordem de Serviço não encontrada");
        }
        integridade.bloquearParaEdicao(request.ordemServicoId());
        if (!java.util.Objects.equals(entity.getServicoId(), request.servicoId())) validarServicoAtivo(request.servicoId());
        if (!java.util.Objects.equals(entity.getMecanicoExecutorId(), request.mecanicoExecutorId())) {
            validarMecanico(request.mecanicoExecutorId());
        }
        mapper.updateEntityFromRequest(request, entity);
        return concluir(entity);
    }

    public void delete(Long id) {
        var item = findOwned(id);
        var ordem = integridade.bloquearParaEdicao(item.getOrdemServico().getId());
        repository.delete(item);
        repository.flush();
        integridade.recalcular(ordem, true);
    }

    private ItemOSServicoResponse concluir(ItemOSServico entity) {
        if (entity.getServicoId() == null && (entity.getDescricao() == null || entity.getDescricao().isBlank())) {
            throw new IllegalArgumentException("Selecione um serviço ou informe a descrição.");
        }
        var valores = integridade.calcular(entity.getQuantidade(), entity.getValorUnitario(),
                entity.getDescontoPercentual(), entity.getDescontoValor());
        entity.setValorTotal(valores.bruto());
        entity.setDescontoValor(valores.desconto());
        entity.setValorFinal(valores.liquido());
        var salvo = repository.saveAndFlush(entity);
        integridade.recalcular(salvo.getOrdemServico(), true);
        return mapper.toResponse(salvo);
    }

    private void validarMecanico(Long id) {
        if (id != null && funcionarios.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .filter(f -> f.getStatus() == StatusFuncionario.ATIVO).isEmpty()) {
            throw new ResourceNotFoundException("Mecânico ativo não encontrado");
        }
    }

    private ItemOSServico findOwned(Long id) {
        return repository.findByIdAndOrdemServicoEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado"));
    }

    private Servico validarServicoAtivo(Long servicoId) {
        if (servicoId == null) return null;
        var servico = servicoRepository.findByIdAndEmpresaId(servicoId, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Serviço não encontrado"));
        if (!Boolean.TRUE.equals(servico.getAtivo())) {
            throw new com.neritech.saas.common.exception.BusinessException("Serviço inativo não pode ser incluído na ordem de serviço.");
        }
        return servico;
    }
}
