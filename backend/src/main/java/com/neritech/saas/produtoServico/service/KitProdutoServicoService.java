package com.neritech.saas.produtoServico.service;

import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.produtoServico.domain.ItemKitProdutoServico;
import com.neritech.saas.produtoServico.domain.KitProdutoServico;
import com.neritech.saas.produtoServico.dto.KitProdutoServicoRequest;
import com.neritech.saas.produtoServico.dto.KitProdutoServicoResponse;
import com.neritech.saas.produtoServico.repository.KitProdutoServicoRepository;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import com.neritech.saas.produtoServico.repository.ServicoRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class KitProdutoServicoService {
    private final KitProdutoServicoRepository kits;
    private final ProdutoRepository produtos;
    private final ServicoRepository servicos;
    public KitProdutoServicoService(KitProdutoServicoRepository kits, ProdutoRepository produtos, ServicoRepository servicos) {
        this.kits = kits; this.produtos = produtos; this.servicos = servicos;
    }
    @Transactional(readOnly = true)
    public Page<KitProdutoServicoResponse> listar(Long empresaId, String busca, Pageable pageable) {
        Long empresa = TenantAccess.require(empresaId);
        return kits.listar(empresa, busca == null || busca.isBlank() ? "" : busca.trim(), pageable).map(this::resposta);
    }
    @Transactional(readOnly = true)
    public KitProdutoServicoResponse buscar(Long id) {
        return kits.findByIdAndEmpresaId(id, TenantAccess.requireCurrent()).map(this::resposta)
                .orElseThrow(() -> new EntityNotFoundException("Kit não encontrado."));
    }
    @Transactional
    public KitProdutoServicoResponse criar(KitProdutoServicoRequest request) {
        validarItens(request.itens());
        KitProdutoServico kit = new KitProdutoServico();
        kit.setEmpresaId(TenantAccess.requireCurrent());
        kit.setDescricao(request.descricao().trim());
        kit.setAcrescimoPercentual(request.acrescimoPercentual());
        kit.setAtivo(true);
        kit.setItens(mapearItens(request.itens(), kit.getEmpresaId()));
        return resposta(kits.save(kit));
    }
    @Transactional
    public KitProdutoServicoResponse atualizar(Long id, KitProdutoServicoRequest request) {
        Long empresa = TenantAccess.requireCurrent();
        KitProdutoServico kit = kits.findByIdAndEmpresaId(id, empresa).orElseThrow(() -> new EntityNotFoundException("Kit não encontrado."));
        validarItens(request.itens());
        kit.setDescricao(request.descricao().trim());
        kit.setAcrescimoPercentual(request.acrescimoPercentual());
        kit.setItens(mapearItens(request.itens(), empresa));
        return resposta(kits.save(kit));
    }
    @Transactional
    public void excluir(Long id) {
        KitProdutoServico kit = kits.findByIdAndEmpresaId(id, TenantAccess.requireCurrent()).orElseThrow(() -> new EntityNotFoundException("Kit não encontrado."));
        kits.delete(kit);
    }
    private void validarItens(List<KitProdutoServicoRequest.Item> itens) {
        Set<String> ids = new HashSet<>();
        for (var item : itens) {
            if (!"PECA".equals(item.tipoItem()) && !"SERVICO".equals(item.tipoItem())) throw new BusinessException("O tipo do item deve ser PECA ou SERVICO.");
            if (!ids.add(item.tipoItem() + ":" + item.itemId())) throw new BusinessException("O mesmo item não pode ser incluído duas vezes no kit.");
        }
    }
    private List<ItemKitProdutoServico> mapearItens(List<KitProdutoServicoRequest.Item> itens, Long empresa) {
        return itens.stream().map(dto -> {
            if ("PECA".equals(dto.tipoItem())) {
                produtos.findByIdAndEmpresaId(dto.itemId(), empresa).orElseThrow(() -> new EntityNotFoundException("Peça não encontrada nesta empresa."));
            } else {
                servicos.findByIdAndEmpresaId(dto.itemId(), empresa).orElseThrow(() -> new EntityNotFoundException("Serviço não encontrado nesta empresa."));
            }
            ItemKitProdutoServico item = new ItemKitProdutoServico();
            item.setTipoItem(dto.tipoItem()); item.setQuantidade(dto.quantidade());
            item.setAcrescimoPercentual(dto.acrescimoPercentual() == null ? BigDecimal.ZERO : dto.acrescimoPercentual());
            if ("PECA".equals(dto.tipoItem())) item.setProdutoId(dto.itemId()); else item.setServicoId(dto.itemId());
            return item;
        }).toList();
    }
    private KitProdutoServicoResponse resposta(KitProdutoServico kit) {
        return new KitProdutoServicoResponse(kit.getId(), kit.getDescricao(), kit.getAcrescimoPercentual(), kit.getAtivo(),
                kit.getItens().stream().map(i -> new KitProdutoServicoResponse.Item(i.getId(), i.getTipoItem(),
                        "PECA".equals(i.getTipoItem()) ? i.getProdutoId() : i.getServicoId(), i.getQuantidade(), i.getAcrescimoPercentual())).toList(), kit.getDataCadastro());
    }
}
