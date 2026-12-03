package com.neritech.saas.estoque.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.estoque.domain.LocalizacaoEstoque;
import com.neritech.saas.estoque.domain.MovimentacaoEstoque;
import com.neritech.saas.estoque.domain.enums.TipoMovimentacao;
import com.neritech.saas.estoque.dto.MovimentacaoEstoqueRequest;
import com.neritech.saas.estoque.dto.MovimentacaoEstoqueResponse;
import com.neritech.saas.estoque.dto.AjusteEstoqueRequest;
import com.neritech.saas.estoque.dto.AjusteEstoqueProdutoResponse;
import com.neritech.saas.estoque.mapper.MovimentacaoEstoqueMapper;
import com.neritech.saas.estoque.repository.LocalizacaoEstoqueRepository;
import com.neritech.saas.estoque.repository.MovimentacaoEstoqueRepository;
import com.neritech.saas.produtoServico.domain.Fornecedor;
import com.neritech.saas.produtoServico.domain.Produto;
import com.neritech.saas.produtoServico.repository.FornecedorRepository;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;

import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
public class MovimentacaoEstoqueService {

    private final MovimentacaoEstoqueRepository repository;
    private final ProdutoRepository produtoRepository;
    private final LocalizacaoEstoqueRepository localizacaoRepository;
    private final FornecedorRepository fornecedorRepository;
    private final com.neritech.saas.estoque.repository.EstoqueRepository estoqueRepository;
    private final com.neritech.saas.financeiro.service.ContasPagarService contasPagarService;
    private final MovimentacaoEstoqueMapper mapper;
    private final UsuarioRepository usuarioRepository;

    public MovimentacaoEstoqueService(MovimentacaoEstoqueRepository repository,
            ProdutoRepository produtoRepository,
            LocalizacaoEstoqueRepository localizacaoRepository,
            FornecedorRepository fornecedorRepository,
            com.neritech.saas.estoque.repository.EstoqueRepository estoqueRepository,
            com.neritech.saas.financeiro.service.ContasPagarService contasPagarService,
            MovimentacaoEstoqueMapper mapper,
            UsuarioRepository usuarioRepository) {
        this.repository = repository;
        this.produtoRepository = produtoRepository;
        this.localizacaoRepository = localizacaoRepository;
        this.fornecedorRepository = fornecedorRepository;
        this.estoqueRepository = estoqueRepository;
        this.contasPagarService = contasPagarService;
        this.mapper = mapper;
        this.usuarioRepository = usuarioRepository;
    }

    @Transactional
    public MovimentacaoEstoqueResponse create(MovimentacaoEstoqueRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        if (request.tipoMovimentacao() == TipoMovimentacao.AJUSTE) {
            throw new IllegalArgumentException("Use o fluxo de correção para informar o novo saldo contado");
        }
        Produto produto = produtoRepository.findByIdAndEmpresaId(request.produtoId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Produto nÃ£o encontrado"));

        MovimentacaoEstoque entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setProduto(produto);
        entity.setDataMovimentacao(LocalDateTime.now());
        if (entity.getDataEmissao() == null) entity.setDataEmissao(java.time.LocalDate.now());

        if (request.localizacaoOrigemId() != null) {
            LocalizacaoEstoque origem = localizacaoRepository.findByIdAndEmpresaId(request.localizacaoOrigemId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("LocalizaÃ§Ã£o de origem nÃ£o encontrada"));
            entity.setLocalizacaoOrigem(origem);
        }

        if (request.localizacaoDestinoId() != null) {
            LocalizacaoEstoque destino = localizacaoRepository.findByIdAndEmpresaId(request.localizacaoDestinoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("LocalizaÃ§Ã£o de destino nÃ£o encontrada"));
            entity.setLocalizacaoDestino(destino);
        }

        if (request.fornecedorId() != null) {
            Fornecedor fornecedor = fornecedorRepository.findByIdAndEmpresaId(request.fornecedorId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Fornecedor nÃ£o encontrado"));
            entity.setFornecedor(fornecedor);
        }

        if (request.valorUnitario() != null && request.quantidade() != null) {
            entity.setValorTotal(request.valorUnitario().multiply(request.quantidade()));
        }

        SaldoMovimentado saldo = atualizarSaldoEstoque(empresaId, produto, request.tipoMovimentacao(), request.quantidade());
        if (saldo != null) {
            entity.setQuantidadeAnterior(saldo.anterior());
            entity.setQuantidadeAtual(saldo.atual());
        }
        MovimentacaoEstoque saved = repository.save(entity);

        // Se for Entrada e tiver fornecedor, gerar Contas a Pagar
        if (request.tipoMovimentacao() == TipoMovimentacao.ENTRADA && request.fornecedorId() != null) {
            gerarContasPagar(request);
        }

        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<AjusteEstoqueProdutoResponse> buscarProdutosParaAjuste(
            Long empresaId, String tipoProduto, String busca, Pageable pageable) {
        Long tenantId = TenantAccess.require(empresaId);
        if (!"PECA".equals(tipoProduto) && !"INSUMO".equals(tipoProduto)) {
            throw new IllegalArgumentException("Tipo de produto inválido");
        }
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new IllegalArgumentException("A busca deve ter no máximo 100 caracteres");
        return produtoRepository.buscarAtivosParaAjuste(tenantId, termo, tipoProduto, pageable)
                .map(produto -> new AjusteEstoqueProdutoResponse(
                        produto.getId(),
                        produto.getNome(),
                        produto.getCodigoInterno(),
                        produto.getTipoProduto(),
                        produto.getQuantidadeEstoque() == null ? java.math.BigDecimal.ZERO : produto.getQuantidadeEstoque()));
    }

    @Transactional(readOnly = true)
    public Page<MovimentacaoEstoqueResponse> buscarAjustes(Long empresaId, Pageable pageable) {
        return repository.findByEmpresaIdAndTipoMovimentacao(TenantAccess.require(empresaId), TipoMovimentacao.AJUSTE, pageable)
                .map(mapper::toResponse);
    }

    @Transactional
    public MovimentacaoEstoqueResponse ajustarSaldo(AjusteEstoqueRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        Produto produto = produtoRepository.findByIdAndEmpresaId(request.produtoId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Produto não encontrado nesta empresa"));
        var saldos = estoqueRepository.bloquearPorEmpresaEProduto(empresaId, produto.getId());
        if (saldos.isEmpty()) {
            produto = produtoRepository.bloquearPorIdAndEmpresaId(produto.getId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Produto não encontrado nesta empresa"));
            saldos = estoqueRepository.bloquearPorEmpresaEProduto(empresaId, produto.getId());
        }
        if (saldos.size() > 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O produto possui mais de um saldo de estoque; reconcilie os registros antes do ajuste.");
        }

        java.math.BigDecimal saldoAnterior;
        if (saldos.isEmpty() || saldos.get(0).getQuantidadeAtual() == null) {
            saldoAnterior = produto.getQuantidadeEstoque() == null
                    ? java.math.BigDecimal.ZERO : produto.getQuantidadeEstoque();
        } else {
            saldoAnterior = saldos.get(0).getQuantidadeAtual();
        }
        java.math.BigDecimal saldoAtual = request.quantidadeAtual().setScale(2, java.math.RoundingMode.UNNECESSARY);
        java.math.BigDecimal diferenca = saldoAtual.subtract(saldoAnterior);
        if (diferenca.signum() == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O novo saldo é igual ao saldo atual; nenhum ajuste foi registrado.");
        }

        com.neritech.saas.estoque.domain.Estoque estoque;
        if (saldos.isEmpty()) {
            estoque = new com.neritech.saas.estoque.domain.Estoque();
            estoque.setEmpresaId(empresaId);
            estoque.setProduto(produto);
        } else {
            estoque = saldos.get(0);
        }
        estoque.setQuantidadeAtual(saldoAtual);
        estoqueRepository.save(estoque);

        MovimentacaoEstoque movimento = new MovimentacaoEstoque();
        movimento.setEmpresaId(empresaId);
        movimento.setProduto(produto);
        movimento.setTipoMovimentacao(TipoMovimentacao.AJUSTE);
        movimento.setSubtipoMovimentacao(diferenca.signum() > 0 ? "ACRESCIMO" : "REDUCAO");
        movimento.setQuantidade(diferenca.abs());
        movimento.setQuantidadeAnterior(saldoAnterior);
        movimento.setQuantidadeAtual(saldoAtual);
        movimento.setDocumentoTipo("CORRECAO_ESTOQUE");
        movimento.setMotivo(request.motivo().trim());
        movimento.setObservacoes(request.observacoes() == null || request.observacoes().isBlank()
                ? null : request.observacoes().trim());
        movimento.setUsuarioResponsavel(usuarioAutenticado(empresaId));
        movimento.setDataMovimentacao(LocalDateTime.now());
        movimento.setDataEmissao(java.time.LocalDate.now());
        return mapper.toResponse(repository.save(movimento));
    }

    private Long usuarioAutenticado(Long empresaId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Autenticação necessária para registrar o ajuste");
        }
        return usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(authentication.getName(), empresaId)
                .map(Usuario::getId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Não foi possível identificar o usuário autenticado nesta empresa"));
    }

    private void gerarContasPagar(MovimentacaoEstoqueRequest request) {
        contasPagarService.create(request.empresaId(), new com.neritech.saas.financeiro.dto.ContasPagarRequest(
                "Compra de Produto - Mov. Estoque",
                request.fornecedorId(),
                null, // funcionarioId
                null, // tipoFavorecido (compatibilidade de lançamentos legados)
                null, // tipoDocumentoId
                java.math.BigDecimal.ZERO, // valorAcrescimoDesconto
                null, // grupoId
                null, // etiquetaId
                request.documentoNumero() != null ? request.documentoNumero() : "MOV-" + System.currentTimeMillis(), // numeroDocumento
                java.time.LocalDate.now(), // dataEmissao
                java.time.LocalDate.now().plusDays(30), // dataVencimento
                null, // dataPagamento
                null, // dataAgendamento
                request.valorUnitario().multiply(request.quantidade()), // valorOriginal
                java.math.BigDecimal.ZERO, // valorPago
                java.math.BigDecimal.ZERO, // valorJuros
                java.math.BigDecimal.ZERO, // valorMulta
                java.math.BigDecimal.ZERO, // valorDesconto
                request.valorUnitario().multiply(request.quantidade()), // saldoDevedor
                com.neritech.saas.financeiro.domain.enums.StatusTitulo.ABERTO,
                com.neritech.saas.financeiro.domain.enums.TipoTitulo.DUPLICATA,
                null, // formaPagamentoId
                null, // contaBancariaId
                null, // centroCustoId
                null, // planoContasId
                request.documentoNumero() != null ? request.documentoNumero() : "MOV-" + System.currentTimeMillis(), // numeroTitulo
                null, // codigoBarras
                "Gerado automaticamente pela entrada de estoque do produto ID: " + request.produtoId() // observacoes
        ));
    }

    private SaldoMovimentado atualizarSaldoEstoque(Long empresaId, Produto produto, TipoMovimentacao tipo, java.math.BigDecimal qtd) {
        if (tipo != TipoMovimentacao.ENTRADA && tipo != TipoMovimentacao.SAIDA) return null;
        if (qtd == null || qtd.signum() <= 0 || qtd.scale() > 2) {
            throw new IllegalArgumentException("A quantidade da movimentação deve ser maior que zero e ter até duas casas decimais");
        }

        var saldos = estoqueRepository.bloquearPorEmpresaEProduto(empresaId, produto.getId());
        if (saldos.isEmpty()) {
            produto = produtoRepository.bloquearPorIdAndEmpresaId(produto.getId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Produto não encontrado nesta empresa"));
            saldos = estoqueRepository.bloquearPorEmpresaEProduto(empresaId, produto.getId());
        }
        com.neritech.saas.estoque.domain.Estoque estoque;
        if (saldos.isEmpty()) {
            estoque = new com.neritech.saas.estoque.domain.Estoque();
            estoque.setEmpresaId(empresaId);
            estoque.setProduto(produto);
        } else {
            estoque = saldos.get(0);
        }
        java.math.BigDecimal anterior = estoque.getQuantidadeAtual() != null
                ? estoque.getQuantidadeAtual()
                : produto.getQuantidadeEstoque() == null ? java.math.BigDecimal.ZERO : produto.getQuantidadeEstoque();
        java.math.BigDecimal atual = tipo == TipoMovimentacao.ENTRADA ? anterior.add(qtd) : anterior.subtract(qtd);
        estoque.setQuantidadeAtual(atual);
        estoqueRepository.save(estoque);
        return new SaldoMovimentado(anterior, atual);
    }

    private record SaldoMovimentado(java.math.BigDecimal anterior, java.math.BigDecimal atual) {}

    @Transactional(readOnly = true)
    public MovimentacaoEstoqueResponse findById(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("MovimentaÃ§Ã£o nÃ£o encontrada"));
    }

    @Transactional(readOnly = true)
    public Page<MovimentacaoEstoqueResponse> findByEmpresa(Long empresaId, Pageable pageable) {
        return repository.findByEmpresaId(TenantAccess.require(empresaId), pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<MovimentacaoEstoqueResponse> findByEmpresaAndProduto(Long empresaId, Long produtoId,
            Pageable pageable) {
        return repository.findByEmpresaIdAndProdutoId(TenantAccess.require(empresaId), produtoId, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<MovimentacaoEstoqueResponse> findByEmpresaAndTipo(Long empresaId, TipoMovimentacao tipo,
            Pageable pageable) {
        return repository.findByEmpresaIdAndTipoMovimentacao(TenantAccess.require(empresaId), tipo, pageable)
                .map(mapper::toResponse);
    }
}
