package com.neritech.saas.estoque.service;

import com.neritech.saas.estoque.domain.*;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.estoque.domain.enums.StatusItemInventario;
import com.neritech.saas.estoque.domain.enums.StatusInventario;
import com.neritech.saas.estoque.dto.ItemInventarioRequest;
import com.neritech.saas.estoque.dto.ItemInventarioResponse;
import com.neritech.saas.estoque.mapper.ItemInventarioMapper;
import com.neritech.saas.estoque.repository.*;
import com.neritech.saas.produtoServico.domain.Produto;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import jakarta.persistence.EntityNotFoundException;
import java.time.LocalDateTime;
import java.math.BigDecimal;
import java.math.RoundingMode;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

@Service
public class ItemInventarioService {

    private final ItemInventarioRepository repository;
    private final InventarioRepository inventarioRepository;
    private final ProdutoRepository produtoRepository;
    private final LocalizacaoEstoqueRepository localizacaoRepository;
    private final UsuarioRepository usuarioRepository;
    private final ItemInventarioMapper mapper;

    public ItemInventarioService(ItemInventarioRepository repository,
            InventarioRepository inventarioRepository,
            ProdutoRepository produtoRepository,
            LocalizacaoEstoqueRepository localizacaoRepository,
            UsuarioRepository usuarioRepository,
            ItemInventarioMapper mapper) {
        this.repository = repository;
        this.inventarioRepository = inventarioRepository;
        this.produtoRepository = produtoRepository;
        this.localizacaoRepository = localizacaoRepository;
        this.usuarioRepository = usuarioRepository;
        this.mapper = mapper;
    }

    @Transactional
    public ItemInventarioResponse create(ItemInventarioRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        Inventario inventario = inventarioRepository.findByIdAndEmpresaIdForUpdate(request.inventarioId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("InventÃ¡rio nÃ£o encontrado"));
        validarInventarioEditavel(inventario);

        Produto produto = produtoRepository.findByIdAndEmpresaId(request.produtoId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Produto nÃ£o encontrado"));

        ItemInventario entity = mapper.toEntity(request);
        entity.setInventario(inventario);
        entity.setProduto(produto);
        entity.setQuantidadeSistema(quantidadeAtual(produto));

        if (request.localizacaoId() != null) {
            LocalizacaoEstoque localizacao = localizacaoRepository.findByIdAndEmpresaId(request.localizacaoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("LocalizaÃ§Ã£o nÃ£o encontrada"));
            entity.setLocalizacao(localizacao);
        }

        if (request.quantidadeContada() != null) {
            entity.setDiferenca(request.quantidadeContada().subtract(entity.getQuantidadeSistema()));
            entity.setDataContagem(LocalDateTime.now());
            entity.setUsuarioContagem(usuarioAtual());
        } else {
            entity.setDiferenca(null);
            entity.setDataContagem(null);
            entity.setUsuarioContagem(null);
        }

        entity.setStatus(statusInicial(request));

        calcularValores(entity, request.valorUnitario());

        ItemInventario saved = repository.save(entity);
        atualizarTotais(inventario);
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public ItemInventarioResponse findById(Long id) {
        return repository.findByIdAndInventarioEmpresaId(id, TenantAccess.requireCurrent())
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Item de inventÃ¡rio nÃ£o encontrado"));
    }

    @Transactional(readOnly = true)
    public Page<ItemInventarioResponse> findByInventario(Long inventarioId, Pageable pageable) {
        Long empresaId = TenantAccess.requireCurrent();
        inventarioRepository.findByIdAndEmpresaId(inventarioId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("InventÃ¡rio nÃ£o encontrado"));
        return repository.findByInventarioIdAndInventarioEmpresaId(inventarioId, empresaId, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<ItemInventarioResponse> findByInventarioAndStatus(Long inventarioId, StatusItemInventario status,
            Pageable pageable) {
        Long empresaId = TenantAccess.requireCurrent();
        inventarioRepository.findByIdAndEmpresaId(inventarioId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("InventÃ¡rio nÃ£o encontrado"));
        return repository.findByInventarioIdAndInventarioEmpresaIdAndStatus(inventarioId, empresaId, status, pageable)
                .map(mapper::toResponse);
    }

    @Transactional
    public ItemInventarioResponse update(Long id, ItemInventarioRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        ItemInventario entity = repository.findByIdAndInventarioEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Item de inventÃ¡rio nÃ£o encontrado"));

        if (!entity.getInventario().getId().equals(request.inventarioId())) {
            throw new IllegalArgumentException("O item não pode ser transferido para outro inventário");
        }
        Inventario inventario = inventarioRepository.findByIdAndEmpresaIdForUpdate(request.inventarioId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Inventário não encontrado"));
        validarInventarioEditavel(inventario);

        StatusItemInventario statusAnterior = entity.getStatus();
        BigDecimal quantidadeContadaAnterior = entity.getQuantidadeContada();
        Long localizacaoAnteriorId = entity.getLocalizacao() == null ? null : entity.getLocalizacao().getId();
        String loteAnterior = entity.getLoteNumero();
        BigDecimal valorUnitarioAnterior = entity.getValorUnitario();

        Produto produto = produtoRepository.findByIdAndEmpresaId(request.produtoId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Produto nÃ£o encontrado"));

        Long produtoAnteriorId = entity.getProduto().getId();
        mapper.updateEntityFromRequest(request, entity);
        entity.setProduto(produto);
        if (!produtoAnteriorId.equals(produto.getId())) {
            entity.setQuantidadeSistema(quantidadeAtual(produto));
        }

        if (request.localizacaoId() != null) {
            LocalizacaoEstoque localizacao = localizacaoRepository.findByIdAndEmpresaId(request.localizacaoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("LocalizaÃ§Ã£o nÃ£o encontrada"));
            entity.setLocalizacao(localizacao);
        } else {
            entity.setLocalizacao(null);
        }

        if (statusAnterior == StatusItemInventario.CONFERIDO && request.status() == StatusItemInventario.CONFERIDO
                && (!java.util.Objects.equals(quantidadeContadaAnterior, request.quantidadeContada())
                    || !produtoAnteriorId.equals(produto.getId())
                    || !java.util.Objects.equals(localizacaoAnteriorId, request.localizacaoId())
                    || !java.util.Objects.equals(loteAnterior, request.loteNumero())
                    || !java.util.Objects.equals(valorUnitarioAnterior, request.valorUnitario()))) {
            throw new IllegalArgumentException("Reabra a conferência para CONTADO antes de alterar um item conferido");
        }

        if (request.quantidadeContada() != null) {
            entity.setDiferenca(request.quantidadeContada().subtract(entity.getQuantidadeSistema()));
            entity.setDataContagem(LocalDateTime.now());
            entity.setUsuarioContagem(usuarioAtual());
        } else {
            entity.setDiferenca(null);
            entity.setDataContagem(null);
            entity.setUsuarioContagem(null);
        }

        atualizarStatusEConferencia(entity, request);

        calcularValores(entity, request.valorUnitario());

        ItemInventario saved = repository.save(entity);
        atualizarTotais(inventario);
        return mapper.toResponse(saved);
    }

    @Transactional
    public void delete(Long id) {
        ItemInventario entity = repository.findByIdAndInventarioEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Item de inventÃ¡rio nÃ£o encontrado"));
        Inventario inventario = inventarioRepository.findByIdAndEmpresaIdForUpdate(
                entity.getInventario().getId(), TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Inventário não encontrado"));
        validarInventarioEditavel(inventario);
        repository.delete(entity);
        atualizarTotais(inventario);
    }

    private void validarInventarioEditavel(Inventario inventario) {
        if (inventario.getStatus() != StatusInventario.PLANEJADO
                && inventario.getStatus() != StatusInventario.EM_ANDAMENTO) {
            throw new IllegalArgumentException("Itens de inventário finalizados ou cancelados não podem ser alterados");
        }
    }

    private BigDecimal quantidadeAtual(Produto produto) {
        return produto.getQuantidadeEstoque() == null ? BigDecimal.ZERO : produto.getQuantidadeEstoque();
    }

    private StatusItemInventario statusInicial(ItemInventarioRequest request) {
        if (request.status() == StatusItemInventario.AJUSTADO || request.status() == StatusItemInventario.CONFERIDO) {
            throw new IllegalArgumentException("Ajuste ou conferência só pode ocorrer após o registro da contagem");
        }
        return request.quantidadeContada() == null ? StatusItemInventario.PENDENTE : StatusItemInventario.CONTADO;
    }

    private void atualizarStatusEConferencia(ItemInventario entity, ItemInventarioRequest request) {
        if (request.status() == StatusItemInventario.AJUSTADO) {
            throw new IllegalArgumentException("Ajuste de saldo não está disponível sem lançamento de movimentação");
        }
        if (request.status() == StatusItemInventario.CONFERIDO) {
            if (request.quantidadeContada() == null) {
                throw new IllegalArgumentException("Informe a quantidade contada antes de conferir o item");
            }
            entity.setStatus(StatusItemInventario.CONFERIDO);
            entity.setUsuarioConferencia(usuarioAtual());
            entity.setDataConferencia(LocalDateTime.now());
            return;
        }
        entity.setStatus(request.quantidadeContada() == null
                ? StatusItemInventario.PENDENTE
                : StatusItemInventario.CONTADO);
        entity.setUsuarioConferencia(null);
        entity.setDataConferencia(null);
    }

    private Long usuarioAtual() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) return null;
        return usuarioRepository.findByEmailIgnoreCase(authentication.getName())
                .map(Usuario::getId)
                .orElse(null);
    }

    private void calcularValores(ItemInventario entity, BigDecimal valorUnitario) {
        entity.setValorUnitario(valorUnitario);
        if (valorUnitario == null) {
            entity.setValorTotalSistema(null);
            entity.setValorTotalContado(null);
            entity.setDiferencaValor(null);
            return;
        }

        BigDecimal valorSistema = entity.getQuantidadeSistema().multiply(valorUnitario).setScale(2, RoundingMode.HALF_UP);
        entity.setValorTotalSistema(valorSistema);
        if (entity.getQuantidadeContada() == null) {
            entity.setValorTotalContado(null);
            entity.setDiferencaValor(null);
            return;
        }
        BigDecimal valorContado = entity.getQuantidadeContada().multiply(valorUnitario).setScale(2, RoundingMode.HALF_UP);
        entity.setValorTotalContado(valorContado);
        entity.setDiferencaValor(valorContado.subtract(valorSistema));
    }

    private void atualizarTotais(Inventario inventario) {
        Object[] totais = repository.resumirPorInventario(inventario.getId()).get(0);
        inventario.setTotalItensPlanejados(((Number) totais[0]).intValue());
        inventario.setTotalItensContados(((Number) totais[1]).intValue());
        inventario.setTotalDivergencias(((Number) totais[2]).intValue());
        inventario.setValorTotalSistema((BigDecimal) totais[3]);
        inventario.setValorTotalContado((BigDecimal) totais[4]);
        inventario.setDiferencaValor((BigDecimal) totais[5]);
        inventarioRepository.save(inventario);
    }
}
