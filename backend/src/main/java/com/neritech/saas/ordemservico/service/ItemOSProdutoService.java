package com.neritech.saas.ordemservico.service;

import com.neritech.saas.ordemservico.domain.ItemOSProduto;
import com.neritech.saas.ordemservico.dto.ItemOSProdutoRequest;
import com.neritech.saas.ordemservico.dto.ItemOSProdutoResponse;
import com.neritech.saas.ordemservico.mapper.ItemOSProdutoMapper;
import com.neritech.saas.ordemservico.repository.ItemOSProdutoRepository;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import com.neritech.saas.produtoServico.repository.FornecedorRepository;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import com.neritech.saas.estoque.repository.LocalizacaoEstoqueRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.exception.ResourceNotFoundException;

import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
public class ItemOSProdutoService {

    private final ItemOSProdutoRepository repository;
    private final OrdemServicoRepository ordemServicoRepository;
    private final FornecedorRepository fornecedorRepository;
    private final ItemOSProdutoMapper mapper;
    private final ProdutoRepository produtos;
    private final LocalizacaoEstoqueRepository localizacoes;
    private final IntegridadeItensOrdem integridade;

    public ItemOSProdutoService(ItemOSProdutoRepository repository, OrdemServicoRepository ordemServicoRepository,
            FornecedorRepository fornecedorRepository, ItemOSProdutoMapper mapper, ProdutoRepository produtos,
            LocalizacaoEstoqueRepository localizacoes, IntegridadeItensOrdem integridade) {
        this.repository = repository;
        this.ordemServicoRepository = ordemServicoRepository;
        this.fornecedorRepository = fornecedorRepository;
        this.mapper = mapper;
        this.produtos = produtos;
        this.localizacoes = localizacoes;
        this.integridade = integridade;
    }

    public ItemOSProdutoResponse create(ItemOSProdutoRequest request) {
        ItemOSProduto entity = mapper.toEntity(request);
        var ordem = integridade.bloquearParaEdicao(request.ordemServicoId());
        entity.setOrdemServico(ordem);
        validarVinculos(entity, null, request);
        return concluir(entity);
    }

    @Transactional(readOnly = true)
    public ItemOSProdutoResponse findById(Long id) {
        ItemOSProduto entity = findOwned(id);
        return mapper.toResponse(entity);
    }

    @Transactional(readOnly = true)
    public List<ItemOSProdutoResponse> findByOrdemServicoId(Long ordemServicoId) {
        ordemServicoRepository.findByIdAndEmpresaId(ordemServicoId, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Ordem de Serviço não encontrada"));
        return repository.findByOrdemServicoId(ordemServicoId).stream()
                .map(mapper::toResponse)
                .collect(Collectors.toList());
    }

    public ItemOSProdutoResponse update(Long id, ItemOSProdutoRequest request) {
        ItemOSProduto entity = findOwned(id);
        Long ordemId = entity.getOrdemServico().getId();
        if (!ordemId.equals(request.ordemServicoId())) {
            throw new ResourceNotFoundException("Ordem de Serviço não encontrada");
        }
        integridade.bloquearParaEdicao(ordemId);
        Long produtoAnterior = entity.getProdutoId();
        mapper.updateEntityFromRequest(request, entity);
        validarVinculos(entity, produtoAnterior, request);
        return concluir(entity);
    }

    public void delete(Long id) {
        var item = findOwned(id);
        var ordem = integridade.bloquearParaEdicao(item.getOrdemServico().getId());
        repository.delete(item);
        repository.flush();
        integridade.recalcular(ordem, true);
    }

    private ItemOSProdutoResponse concluir(ItemOSProduto entity) {
        var valores = integridade.calcular(entity.getQuantidade(), entity.getValorUnitario(),
                entity.getDescontoPercentual(), entity.getDescontoValor());
        entity.setValorTotal(valores.bruto());
        entity.setDescontoValor(valores.desconto());
        entity.setValorFinal(valores.liquido());
        var salvo = repository.saveAndFlush(entity);
        integridade.recalcular(salvo.getOrdemServico(), true);
        return mapper.toResponse(salvo);
    }

    private void validarVinculos(ItemOSProduto entity, Long produtoAnterior, ItemOSProdutoRequest request) {
        var empresa = entity.getOrdemServico().getEmpresaId();
        if (entity.getProdutoId() != null && !Objects.equals(produtoAnterior, entity.getProdutoId())) {
            var produto = produtos.findByIdAndEmpresaId(entity.getProdutoId(), empresa)
                    .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado"));
            if (!Boolean.TRUE.equals(produto.getAtivo())) throw new IllegalArgumentException("Selecione um produto ativo.");
        }
        if (entity.getProdutoId() == null && (entity.getDescricao() == null || entity.getDescricao().isBlank())) {
            throw new IllegalArgumentException("Selecione um produto ou informe a descrição da peça.");
        }
        if (request.localizacaoEstoqueId() != null && localizacoes.findByIdAndEmpresaId(request.localizacaoEstoqueId(), empresa).isEmpty()) {
            throw new ResourceNotFoundException("Localização de estoque não encontrada");
        }
        if (request.fornecedorId() != null) {
            entity.setFornecedor(fornecedorRepository.findByIdAndEmpresaId(request.fornecedorId(), empresa)
                    .orElseThrow(() -> new ResourceNotFoundException("Fornecedor não encontrado")));
        }
    }

    private ItemOSProduto findOwned(Long id) {
        return repository.findByIdAndOrdemServicoEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado"));
    }
}
