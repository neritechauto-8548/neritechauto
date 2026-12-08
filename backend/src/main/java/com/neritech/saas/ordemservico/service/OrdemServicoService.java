package com.neritech.saas.ordemservico.service;

import com.neritech.saas.ordemservico.domain.FotoOS;
import com.neritech.saas.ordemservico.domain.ItemOSProduto;
import com.neritech.saas.ordemservico.domain.ItemOSServico;
import com.neritech.saas.ordemservico.domain.OrdemServico;
import com.neritech.saas.ordemservico.domain.StatusOS;
import com.neritech.saas.ordemservico.dto.*;
import com.neritech.saas.ordemservico.mapper.*;
import com.neritech.saas.ordemservico.repository.*;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.empresa.service.ConfiguracaoComplementarEmpresaService;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.financeiro.repository.FaturaRepository;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import com.neritech.saas.ordemservico.domain.enums.MetodoAprovacao;
import com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta;
import com.neritech.saas.ordemservico.dto.VendaDiretaIndicadorResponse;
import com.neritech.saas.ordemservico.dto.VendaDiretaListaResponse;
import com.neritech.saas.rh.domain.enums.StatusFuncionario;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import com.neritech.saas.portalCliente.notificacao.PortalNotificacoesService;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
public class OrdemServicoService {

    private final OrdemServicoRepository repository;
    private final StatusOSRepository statusOSRepository;
    private final ItemOSServicoRepository itemOSServicoRepository;
    private final ItemOSProdutoRepository itemOSProdutoRepository;
    private final FotoOSRepository fotoOSRepository;
    private final OrdemServicoMapper mapper;
    private final ItemOSServicoMapper servicoMapper;
    private final ItemOSProdutoMapper produtoMapper;
    private final com.neritech.saas.estoque.service.MovimentacaoEstoqueService movimentacaoEstoqueService;
    private final com.neritech.saas.financeiro.service.ContasReceberService contasReceberService;
    private final com.neritech.saas.financeiro.repository.ContasReceberRepository contasReceberRepository;
    private final com.neritech.saas.financeiro.service.FaturaService faturaService;
    private final com.neritech.saas.cliente.repository.ClienteRepository clienteRepository;
    private final com.neritech.saas.veiculo.repository.VeiculoRepository veiculoRepository;
    private final com.neritech.saas.comunicacao.service.NotificacaoClienteService notificacaoClienteService;
    private final com.neritech.saas.comunicacao.service.EmailSenderService emailSenderService;
    private final com.neritech.saas.produtoServico.repository.ProdutoRepository produtoRepository;
    private final com.neritech.saas.estoque.repository.EstoqueRepository estoqueRepository;
    private final com.neritech.saas.estoque.repository.MovimentacaoEstoqueRepository movimentacaoEstoqueRepository;
    private final ConfiguracaoComplementarEmpresaService configuracoesEmpresa;
    private final EmpresaRepository empresas;
    private final FuncionarioRepository funcionarios;
    private final FaturaRepository faturas;
    private final com.neritech.saas.financeiro.repository.FormaPagamentoRepository formasPagamento;
    private final NamedParameterJdbcTemplate jdbc;
    private final IntegridadeItensOrdem integridadeItens;
    private final PortalNotificacoesService notificacoesPortal;

    public record Responsavel(Long id, String nome) {}
    public record OpcoesAbertura(String empresa, List<Responsavel> responsaveis,
                                 boolean quilometragemObrigatoria, boolean nivelCombustivelObrigatorio) {}
    public record OrdemImportada(Long id, String numeroOS) {}
    public record ResultadoImportacao(List<OrdemImportada> ordens) {}

    public ResultadoImportacao importar(List<OrdemServicoRequest> ordens) {
        var criadas = new java.util.ArrayList<OrdemImportada>();
        for (var ordem : ordens) {
            var criada = create(ordem);
            criadas.add(new OrdemImportada(criada.id(), criada.numeroOS()));
        }
        return new ResultadoImportacao(List.copyOf(criadas));
    }

    @Transactional(readOnly = true)
    public OpcoesAbertura opcoesAbertura() {
        long empresaId = TenantAccess.requireCurrent();
        var empresa = empresas.findById(empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Empresa não encontrada"));
        var nome = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial() : empresa.getNomeFantasia();
        var responsaveis = funcionarios.findByEmpresaIdAndStatus(empresaId, StatusFuncionario.ATIVO).stream()
                .map(f -> new Responsavel(f.getId(), f.getNomeCompleto()))
                .sorted(java.util.Comparator.comparing(Responsavel::nome, String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(Responsavel::id))
                .toList();
        var campos = configuracoesEmpresa.camposObrigatoriosOs();
        return new OpcoesAbertura(nome, responsaveis, campos.quilometragem(), campos.nivelCombustivel());
    }

    public OrdemServicoResponse create(OrdemServicoRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        if (request.tipoOS() == TipoOS.VENDA_PRODUTO) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "A venda direta deve ser criada pelo fluxo próprio.");
        }
        validateRelations(request, empresaId);
        if (repository.existsByEmpresaIdAndNumeroOS(empresaId, request.numeroOS().strip())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Número de OS já existe para esta empresa");
        }

        OrdemServico entity = mapper.toEntity(request);
        entity.setNumeroOS(request.numeroOS().strip());
        if (Boolean.TRUE.equals(entity.getAprovadoCliente())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "A autorização deve ocorrer após a abertura da ordem.");
        }
        entity.setEmpresaId(empresaId);
        validarResponsavel(request.consultorResponsavelId(), empresaId);
        validarResponsavel(request.mecanicoResponsavelId(), empresaId);
        validarCamposAtendimento(entity);

        if (request.statusId() != null) {
            StatusOS status = buscarStatus(request.statusId(), empresaId);
            if (terminal(status) || Boolean.TRUE.equals(status.getExigeAprovacao())) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "Abra a ordem com um status de atendimento ativo.");
            }
            entity.setStatus(status);
        }

        OrdemServico saved = repository.saveAndFlush(entity);
        return enrichResponse(mapper.toResponse(saved));
    }

    @Transactional(readOnly = true)
    public Page<VendaDiretaListaResponse> listarVendasDiretas(Long empresaId, String busca, String situacao,
                                                               LocalDate de, LocalDate ate, Pageable pageable) {
        Long empresaAutorizada = TenantAccess.require(empresaId);
        validarIntervaloDatas(de, ate);
        SituacaoVendaDireta estado = parseSituacaoVenda(situacao);
        Pageable paginaOrdenada = pageable.getSort().isUnsorted()
                ? org.springframework.data.domain.PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(),
                        org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "dataAbertura"))
                : pageable;
        LocalDateTime inicio = de == null ? null : de.atStartOfDay();
        LocalDateTime fimExclusivo = ate == null ? null : ate.plusDays(1).atStartOfDay();
        String termo = busca == null || busca.isBlank() ? null : busca.strip();
        return repository.buscarVendasDiretas(empresaAutorizada, TipoOS.VENDA_PRODUTO, estado,
                inicio, fimExclusivo, termo, paginaOrdenada);
    }

    @Transactional(readOnly = true)
    public List<VendaDiretaIndicadorResponse> indicadoresVendasDiretas(Long empresaId, LocalDate de, LocalDate ate) {
        Long empresaAutorizada = TenantAccess.require(empresaId);
        validarIntervaloDatas(de, ate);
        LocalDateTime inicio = de == null ? null : de.atStartOfDay();
        LocalDateTime fimExclusivo = ate == null ? null : ate.plusDays(1).atStartOfDay();
        return repository.indicadoresVendasDiretas(empresaAutorizada, TipoOS.VENDA_PRODUTO, inicio, fimExclusivo);
    }

    @Transactional(readOnly = true)
    public OrdemServicoResponse findVendaDireta(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        OrdemServico entity = repository.findByIdAndEmpresaId(id, empresaId)
                .filter(venda -> venda.getTipoOS() == TipoOS.VENDA_PRODUTO)
                .orElseThrow(() -> new ResourceNotFoundException("Venda direta não encontrada"));
        return enrichResponse(mapper.toResponse(entity));
    }

    public OrdemServicoResponse criarVendaBalcao(VendaBalcaoRequest request) {
        OrdemServicoRequest dados = request.ordemServico();
        Long empresaId = TenantAccess.require(dados.empresaId());
        if (dados.tipoOS() != com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO) {
            throw new IllegalArgumentException("O tipo do registro deve ser VENDA_PRODUTO.");
        }
        if (request.produtos() == null || request.produtos().isEmpty()) {
            throw new IllegalArgumentException("Adicione ao menos um produto antes de salvar a venda.");
        }
        if (dados.consultorResponsavelId() == null) {
            throw new IllegalArgumentException("Selecione um vendedor ativo antes de salvar a venda.");
        }
        validateRelations(dados, empresaId);
        validarResponsavel(dados.consultorResponsavelId(), empresaId);
        validarFormaPagamento(dados.formaPagamentoId(), empresaId);

        String numero = gerarNumeroVenda(empresaId);
        OrdemServico entity = mapper.toEntity(dados);
        entity.setEmpresaId(empresaId);
        entity.setNumeroOS(numero);
        if (!temPermissao("perm_venda_alterar_data_venda") || dados.dataAbertura() == null) {
            entity.setDataAbertura(LocalDateTime.now());
        }
        entity.setSituacaoVenda(com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta.ABERTA);
        entity.setStatus(null);
        entity.setAprovadoCliente(false);
        entity.setDataAprovacaoCliente(null);
        OrdemServico saved = repository.save(entity);

        BigDecimal totalProdutos = BigDecimal.ZERO;
        for (ItemOSProdutoRequest itemRequest : request.produtos()) {
            ItemOSProduto item = criarItemVenda(itemRequest, saved, empresaId);
            totalProdutos = totalProdutos.add(item.getValorFinal());
            itemOSProdutoRepository.save(item);
        }
        saved.setValorProdutos(totalProdutos);
        saved.setValorServicos(BigDecimal.ZERO);
        saved.setValorTotal(totalProdutos);
        repository.save(saved);
        return findById(saved.getId());
    }

    @Transactional
    public OrdemServicoResponse atualizarVendaBalcao(Long id, VendaBalcaoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        OrdemServico entity = repository.lockByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Venda não encontrada"));
        exigirVendaAberta(entity);
        OrdemServicoRequest dados = request.ordemServico();
        if (dados.tipoOS() != com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO) {
            throw new IllegalArgumentException("O tipo do registro deve ser VENDA_PRODUTO.");
        }
        validateRelations(dados, empresaId);
        if (dados.consultorResponsavelId() == null) {
            throw new IllegalArgumentException("Selecione um vendedor ativo antes de salvar a venda.");
        }
        validarResponsavel(dados.consultorResponsavelId(), empresaId);
        validarFormaPagamento(dados.formaPagamentoId(), empresaId);
        entity.setClienteId(dados.clienteId());
        entity.setConsultorResponsavelId(dados.consultorResponsavelId());
        entity.setFormaPagamentoId(dados.formaPagamentoId());
        entity.setObservacoesInternas(dados.observacoesInternas());
        entity.setObservacoesCliente(dados.observacoesCliente());

        itemOSProdutoRepository.deleteAll(itemOSProdutoRepository.findByOrdemServicoId(id));
        if (request.produtos() == null || request.produtos().isEmpty()) {
            throw new IllegalArgumentException("Adicione ao menos um produto antes de salvar a venda.");
        }
        BigDecimal totalProdutos = BigDecimal.ZERO;
        for (ItemOSProdutoRequest itemRequest : request.produtos()) {
            ItemOSProduto item = criarItemVenda(itemRequest, entity, empresaId);
            totalProdutos = totalProdutos.add(item.getValorFinal());
            itemOSProdutoRepository.save(item);
        }
        entity.setValorProdutos(totalProdutos);
        entity.setValorServicos(BigDecimal.ZERO);
        entity.setValorTotal(totalProdutos);
        repository.save(entity);
        return findById(id);
    }

    @Transactional
    public OrdemServicoResponse autorizarVendaBalcao(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        OrdemServico entity = repository.lockByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Venda não encontrada"));
        exigirVendaAberta(entity);
        List<ItemOSProduto> itens = itemOSProdutoRepository.findByOrdemServicoId(id);
        if (itens.isEmpty()) throw new IllegalStateException("A venda não possui produtos.");

        Map<Long, BigDecimal> quantidadesPorProduto = new LinkedHashMap<>();
        Map<Long, String> descricoesPorProduto = new LinkedHashMap<>();
        for (ItemOSProduto item : itens) {
            if (item.getProdutoId() == null || item.getQuantidade() == null || item.getQuantidade().signum() <= 0) {
                throw new IllegalStateException("A venda contém um produto ou uma quantidade inválida.");
            }
            produtoRepository.findByIdAndEmpresaId(item.getProdutoId(), empresaId)
                    .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado nesta empresa"));
            quantidadesPorProduto.merge(item.getProdutoId(), item.getQuantidade(), BigDecimal::add);
            descricoesPorProduto.putIfAbsent(item.getProdutoId(), item.getDescricao());
        }
        for (var produto : quantidadesPorProduto.entrySet()) {
            var saldos = estoqueRepository.bloquearPorEmpresaEProduto(empresaId, produto.getKey());
            var estoque = saldos.stream().findFirst()
                    .orElseThrow(() -> new IllegalStateException("Não há saldo cadastrado para o produto " + descricoesPorProduto.get(produto.getKey()) + "."));
            if (estoque.getQuantidadeAtual() == null || estoque.getQuantidadeAtual().compareTo(produto.getValue()) < 0) {
                throw new IllegalStateException("Estoque insuficiente para " + descricoesPorProduto.get(produto.getKey()) + ".");
            }
        }

        for (ItemOSProduto item : itens) {
            movimentacaoEstoqueService.create(new com.neritech.saas.estoque.dto.MovimentacaoEstoqueRequest(
                    empresaId, item.getProdutoId(), com.neritech.saas.estoque.domain.enums.TipoMovimentacao.SAIDA,
                    "VENDA_DIRETA", item.getQuantidade(), item.getPrecoCusto(), null, null,
                    "VENDA_DIRETA", entity.getNumeroOS(), entity.getId(), null, item.getLoteNumero(),
                    null, null, "Baixa por autorização da venda direta " + entity.getNumeroOS(),
                    item.getObservacoes(), entity.getCriadoPor() == null ? 1L : entity.getCriadoPor(),
                    entity.getId(), java.time.LocalDate.now()));
        }
        criarTituloVendaDireta(entity);
        entity.setSituacaoVenda(com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta.AUTORIZADA);
        entity.setAprovadoCliente(true);
        entity.setDataAprovacaoCliente(java.time.LocalDateTime.now());
        repository.save(entity);
        return findById(id);
    }

    @Transactional
    public OrdemServicoResponse cancelarVendaBalcao(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        OrdemServico entity = repository.lockByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Venda não encontrada"));
        if (entity.getTipoOS() != com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO) {
            throw new IllegalArgumentException("Este registro não é uma venda direta.");
        }
        var situacao = entity.getSituacaoVenda();
        if (situacao == com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta.CANCELADA) {
            return findById(id);
        }
        if (situacao == com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta.AUTORIZADA) {
            var titulo = contasReceberRepository.findByEmpresaIdAndNumeroTitulo(empresaId, entity.getNumeroOS())
                    .orElseThrow(() -> new IllegalStateException("O título financeiro da venda não foi encontrado."));
            if ((titulo.getValorPago() != null && titulo.getValorPago().signum() > 0)
                    || titulo.getStatus() == com.neritech.saas.financeiro.domain.enums.StatusTitulo.PAGO) {
                throw new IllegalStateException("A venda possui recebimento registrado; faça o estorno financeiro antes de cancelar.");
            }
            List<com.neritech.saas.estoque.domain.MovimentacaoEstoque> baixas = movimentacaoEstoqueRepository
                    .findByEmpresaIdAndDocumentoTipoAndDocumentoIdAndTipoMovimentacao(empresaId, "VENDA_DIRETA", id,
                            com.neritech.saas.estoque.domain.enums.TipoMovimentacao.SAIDA);
            if (baixas.isEmpty() && !itemOSProdutoRepository.findByOrdemServicoId(id).isEmpty()) {
                throw new IllegalStateException("Não foi possível confirmar as baixas de estoque desta venda. Nenhum estorno foi realizado.");
            }
            for (var baixa : baixas) {
                movimentacaoEstoqueService.create(new com.neritech.saas.estoque.dto.MovimentacaoEstoqueRequest(
                        empresaId, baixa.getProduto().getId(), com.neritech.saas.estoque.domain.enums.TipoMovimentacao.ENTRADA,
                        "ESTORNO_VENDA", baixa.getQuantidade(), baixa.getValorUnitario(), null, null,
                        "ESTORNO_VENDA", entity.getNumeroOS(), entity.getId(), null, baixa.getLoteNumero(),
                        null, null, "Estorno de baixa por cancelamento da venda " + entity.getNumeroOS(),
                        null, entity.getCriadoPor() == null ? 1L : entity.getCriadoPor(), entity.getId(),
                        java.time.LocalDate.now()));
            }
            contasReceberService.cancelarVendaDireta(entity.getNumeroOS(), empresaId);
        }
        entity.setSituacaoVenda(com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta.CANCELADA);
        repository.save(entity);
        return findById(id);
    }

    @Transactional(readOnly = true)
    public OrdemServicoResponse findById(Long id) {
        OrdemServico entity = findOwned(id);
        return enrichResponse(mapper.toResponse(entity));
    }

    @Transactional(readOnly = true)
    public Page<OrdemServicoResponse> findByEmpresaId(Long empresaId, String tipoStr, String search, Pageable pageable) {
        return findByEmpresaId(empresaId, tipoStr, search, null, pageable);
    }

    @Transactional(readOnly = true)
    public Page<OrdemServicoResponse> findByEmpresaId(Long empresaId, String tipoStr, String search, String status, Pageable pageable) {
        TenantAccess.require(empresaId);
        java.util.List<com.neritech.saas.ordemservico.domain.enums.TipoOS> tipos;
        if ("ORCAMENTO".equalsIgnoreCase(tipoStr)) {
            tipos = java.util.List.of(com.neritech.saas.ordemservico.domain.enums.TipoOS.ORCAMENTO);
        } else if ("VENDA_PRODUTO".equalsIgnoreCase(tipoStr)) {
            tipos = java.util.List.of(com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO);
        } else {
            // Se for SERVICO, traz todos os tipos EXCETO Orçamento e VENDA_PRODUTO (PDV)
            tipos = java.util.Arrays.stream(com.neritech.saas.ordemservico.domain.enums.TipoOS.values())
                    .filter(t -> t != com.neritech.saas.ordemservico.domain.enums.TipoOS.ORCAMENTO &&
                                 t != com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO)
                    .toList();
        }

        return repository.filtrarPorEmpresaTipoStatusBusca(empresaId, tipos, status, search, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<OrdemServicoResponse> findByEmpresaIdAndStatusId(Long empresaId, Long statusId, Pageable pageable) {
        TenantAccess.require(empresaId);
        return repository.findByEmpresaIdAndStatusId(empresaId, statusId, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<OrdemServicoResponse> findByClienteId(Long clienteId, Pageable pageable) {
        return repository.findByEmpresaIdAndClienteId(TenantAccess.requireCurrent(), clienteId, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public java.util.Optional<OrdemServicoResponse> findByCpfAndNumeroOS(String cpf, String numeroOS) {
        return repository.findByCpfAndNumeroOS(cpf, numeroOS, TenantAccess.requireCurrent())
                .map(entity -> enrichResponse(mapper.toResponse(entity)));
    }

    public OrdemServicoResponse update(Long id, OrdemServicoRequest request) {
        return update(id, request, null);
    }

    public OrdemServicoResponse update(Long id, OrdemServicoRequest request, Integer versao) {
        Long empresaId = TenantAccess.require(request.empresaId());
        OrdemServico entity = repository.lockByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Ordem de serviço não encontrada"));
        if (entity.getTipoOS() == com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO) {
            throw new IllegalStateException("Venda direta deve ser alterada pelo fluxo próprio enquanto estiver aberta.");
        }
        if (request.tipoOS() == TipoOS.VENDA_PRODUTO) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "A venda direta deve ser criada pelo fluxo próprio.");
        }
        conferirVersao(entity, versao);
        validateRelations(request, empresaId);
        var statusAtual = entity.getStatus();
        boolean alterouStatus = request.statusId() != null
                && (statusAtual == null || !request.statusId().equals(statusAtual.getId()));
        if (terminal(statusAtual)) {
            if (versao == null && request.statusId() != null && !alterouStatus && request.tipoOS() == entity.getTipoOS()) {
                return enrichResponse(mapper.toResponse(entity));
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A ordem já foi fechada ou cancelada.");
        }
        String numero = request.numeroOS().strip();
        if (!Objects.equals(entity.getNumeroOS(), numero)) {
            if (Boolean.TRUE.equals(entity.getAprovadoCliente()) || possuiDependenciasDeExclusao(entity)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "O número de uma ordem com histórico deve ser preservado.");
            }
            if (repository.existsByEmpresaIdAndNumeroOS(empresaId, numero)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Número de OS já existe para esta empresa.");
            }
        }
        if (request.consultorResponsavelId() != null
                && !request.consultorResponsavelId().equals(entity.getConsultorResponsavelId())) {
            validarResponsavel(request.consultorResponsavelId(), empresaId);
        }
        if (request.mecanicoResponsavelId() != null
                && !request.mecanicoResponsavelId().equals(entity.getMecanicoResponsavelId())) {
            validarResponsavel(request.mecanicoResponsavelId(), empresaId);
        }
        boolean autorizada = Boolean.TRUE.equals(entity.getAprovadoCliente());
        if (autorizada && Boolean.FALSE.equals(request.aprovadoCliente())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O histórico de autorização da ordem deve ser preservado.");
        }
        mapper.updateEntityFromRequest(request, entity);
        entity.setNumeroOS(numero);
        integridadeItens.recalcular(entity, false);
        validarCamposAtendimento(entity);
        if (!autorizada && Boolean.TRUE.equals(entity.getAprovadoCliente())) {
            if (entity.getClienteId() == null || entity.getMetodoAprovacao() == null) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Vincule o cliente e informe o meio de autorização.");
            }
            entity.setDataAprovacaoCliente(LocalDateTime.now());
        }

        if (alterouStatus) {
            aplicarStatus(entity, buscarStatus(request.statusId(), empresaId));
        }

        OrdemServico updated = repository.saveAndFlush(entity);
        return enrichResponse(mapper.toResponse(updated));
    }

    public OrdemServicoResponse autorizar(Long id, MetodoAprovacao metodo, Integer versao) {
        var ordem = bloquearOrdem(id);
        conferirVersao(ordem, versao);
        exigirOrdemEmAtendimento(ordem);
        if (Boolean.TRUE.equals(ordem.getAprovadoCliente())) {
            return enrichResponse(mapper.toResponse(ordem));
        }
        if (ordem.getClienteId() == null) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Vincule o cliente antes de registrar a autorização.");
        }
        ordem.setAprovadoCliente(true);
        ordem.setMetodoAprovacao(metodo);
        ordem.setDataAprovacaoCliente(LocalDateTime.now());
        return enrichResponse(mapper.toResponse(repository.saveAndFlush(ordem)));
    }

    public OrdemServicoResponse alterarStatus(Long id, Long statusId, Integer versao) {
        var ordem = bloquearOrdem(id);
        conferirVersao(ordem, versao);
        exigirOrdemEmAtendimento(ordem);
        var status = buscarStatus(statusId, ordem.getEmpresaId());
        if (ordem.getStatus() == null || !Objects.equals(ordem.getStatus().getId(), status.getId())) {
            aplicarStatus(ordem, status);
        }
        return enrichResponse(mapper.toResponse(repository.saveAndFlush(ordem)));
    }

    private void aplicarStatus(OrdemServico ordem, StatusOS status) {
        if (Boolean.TRUE.equals(status.getExigeAprovacao()) && !Boolean.TRUE.equals(ordem.getAprovadoCliente())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este status exige autorização do cliente.");
        }
        if (Boolean.TRUE.equals(status.getFinalizaOS())) {
            if (ordem.getClienteId() == null || ordem.getTipoOS() == TipoOS.ORCAMENTO) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Para concluir, vincule o cliente e converta o orçamento em ordem de serviço.");
            }
            integridadeItens.recalcular(ordem, false);
            validarCamposAtendimento(ordem);
            processarFinalizacaoOS(ordem);
            ordem.setDataFechamento(LocalDateTime.now());
        }
        ordem.setStatus(status);
        if (Boolean.TRUE.equals(status.getNotificaCliente())) {
            boolean emailGerenciadoPeloPortal = ordem.getClienteId() != null
                    && notificacoesPortal.possuiVinculoAtivo(ordem.getEmpresaId(), ordem.getClienteId());
            notificacaoClienteService.enviarNotificacaoOS(ordem, status.getTemplateNotificacaoId(),
                    emailGerenciadoPeloPortal);
            if (ordem.getClienteId() != null) {
                boolean manutencao = ordem.getTipoOS() == TipoOS.MANUTENCAO;
                String titulo = manutencao ? "Atualização da manutenção" : "Atualização do serviço";
                String mensagem = manutencao
                        ? "A manutenção da ordem " + ordem.getNumeroOS() + " foi atualizada para " + status.getNome() + "."
                        : "O serviço da ordem " + ordem.getNumeroOS() + " foi atualizado para " + status.getNome() + ".";
                notificacoesPortal.registrarEventoOperacional(ordem.getEmpresaId(), ordem.getClienteId(),
                        manutencao ? "MANUTENCAO" : "SERVICO",
                        "ORDEM_SERVICO:" + ordem.getId() + ":STATUS:" + status.getId() + ":VERSAO:" + (ordem.getVersao() + 1),
                        titulo, mensagem, "ORDEM_SERVICO", Long.toString(ordem.getId()));
            }
        }
    }

    private void exigirOrdemEmAtendimento(OrdemServico ordem) {
        if (ordem.getTipoOS() == TipoOS.VENDA_PRODUTO || terminal(ordem.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A ordem não está em atendimento.");
        }
    }

    private OrdemServico bloquearOrdem(Long id) {
        return repository.lockByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Ordem de serviço não encontrada"));
    }

    public void atualizarEtiqueta(Long id, Long etiquetaId, Integer versao) {
        Long empresaId = TenantAccess.requireCurrent();
        var ordem = repository.lockByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Ordem de serviço não encontrada"));
        conferirVersao(ordem, versao);
        if (ordem.getTipoOS() == TipoOS.VENDA_PRODUTO) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Etiquetas de oficina se aplicam apenas a ordens de serviço.");
        }
        if (etiquetaId != null && !Boolean.TRUE.equals(jdbc.queryForObject("""
                select exists(select 1 from etiquetas_ordem_servico where id=:id and empresa_id=:empresa)
                """, Map.of("id", etiquetaId, "empresa", empresaId), Boolean.class))) {
            throw new ResourceNotFoundException("Etiqueta não encontrada");
        }
        ordem.setEtiquetaId(etiquetaId);
    }

    private void conferirVersao(OrdemServico entity, Integer versao) {
        if (versao != null && !Objects.equals(versao, entity.getVersao())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A ordem foi alterada. Atualize os dados antes de continuar.");
        }
    }

    private void validarCamposAtendimento(OrdemServico ordem) {
        if (ordem.getTipoOS() == TipoOS.VENDA_PRODUTO) return;

        if (ordem.getDataAbertura() != null && ordem.getDataPromessa() != null
                && ordem.getDataPromessa().isBefore(ordem.getDataAbertura())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "A saída prevista deve ser igual ou posterior à entrada.");
        }
        if (ordem.getValorEntrada() != null && ordem.getValorEntrada().compareTo(ordem.getValorTotal()) > 0) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "O valor de entrada não pode superar o total da ordem.");
        }
        var obrigatorios = configuracoesEmpresa.camposObrigatoriosOs();
        Integer quilometragem = ordem.getQuilometragemEntrada();
        if (quilometragem == null && obrigatorios.quilometragem()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe a quilometragem de entrada.");
        }
        if (quilometragem != null && quilometragem < 0) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "A quilometragem de entrada não pode ser negativa.");
        }
        if (ordem.getNivelCombustivelEntrada() == null && obrigatorios.nivelCombustivel()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe o nível de combustível na entrada.");
        }
    }

    private StatusOS buscarStatus(Long id, Long empresaId) {
        return statusOSRepository.findByIdAndEmpresaId(id, empresaId)
                .filter(status -> Boolean.TRUE.equals(status.getAtivo()))
                .orElseThrow(() -> new ResourceNotFoundException("Status ativo não encontrado"));
    }

    private boolean terminal(StatusOS status) {
        return status != null && (Boolean.TRUE.equals(status.getFinalizaOS()) || Boolean.TRUE.equals(status.getCancelaOS()));
    }

    private void validarResponsavel(Long id, Long empresaId) {
        if (id != null && funcionarios.findByIdAndEmpresaId(id, empresaId)
                .filter(f -> f.getStatus() == StatusFuncionario.ATIVO).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Selecione um responsável ativo da empresa.");
        }
    }

    private void baixarEstoqueOs(OrdemServico os) {
        List<ItemOSProduto> produtos = itemOSProdutoRepository.findByOrdemServicoId(os.getId());
        for (ItemOSProduto item : produtos) {
            if (item.getProdutoId() != null && item.getQuantidade() != null) {
                movimentacaoEstoqueService.create(new com.neritech.saas.estoque.dto.MovimentacaoEstoqueRequest(
                        os.getEmpresaId(),
                        item.getProdutoId(),
                        com.neritech.saas.estoque.domain.enums.TipoMovimentacao.SAIDA,
                        null, // subtipoMovimentacao
                        item.getQuantidade(),
                        item.getValorUnitario(),
                        item.getLocalizacaoEstoqueId(),
                        null, // localizacaoDestinoId
                        "ORDEM_SERVICO", // documentoTipo
                        os.getNumeroOS(), // documentoNumero
                        os.getId(), // documentoId
                        null, // fornecedorId
                        null, // loteNumero
                        null, // dataValidade
                        null, // dataFabricacao
                        "Saída automática por finalização da OS " + os.getNumeroOS(), // motivo
                        null, // observacoes
                        os.getMecanicoResponsavelId() != null ? os.getMecanicoResponsavelId() : os.getCriadoPor(), // usuarioResponsavel
                        os.getId(), // ordemServicoId
                        null // dataEmissao
                ));
            }
        }
    }

    private void processarFinalizacaoOS(OrdemServico os) {
        if (configuracoesEmpresa.baixaAutomaticaEstoqueOs()) {
            baixarEstoqueOs(os);
        }
        boolean isVendaBalcao = os.getTipoOS() == com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO;
        var statusTitulo = isVendaBalcao ? com.neritech.saas.financeiro.domain.enums.StatusTitulo.PAGO : com.neritech.saas.financeiro.domain.enums.StatusTitulo.ABERTO;
        var valorRecebido = isVendaBalcao ? os.getValorTotal() : java.math.BigDecimal.ZERO;
        var saldoDevedor = isVendaBalcao ? java.math.BigDecimal.ZERO : os.getValorTotal();
        var dataRecebimento = isVendaBalcao ? java.time.LocalDate.now() : null;

        // 2. Lançamento Financeiro (Contas a Receber)
        java.util.Optional<com.neritech.saas.financeiro.domain.ContasReceber> crOpt = contasReceberRepository.findByEmpresaIdAndNumeroTitulo(os.getEmpresaId(), os.getNumeroOS());
        if (crOpt.isPresent()) {
            com.neritech.saas.financeiro.domain.ContasReceber cr = crOpt.get();
            cr.setValorNominal(os.getValorTotal() != null ? os.getValorTotal() : java.math.BigDecimal.ZERO);
            java.math.BigDecimal valorPago = cr.getValorPago() != null ? cr.getValorPago() : java.math.BigDecimal.ZERO;
            java.math.BigDecimal pendente = cr.getValorNominal().subtract(valorPago);
            cr.setValorPendente(pendente);
            if (pendente.compareTo(java.math.BigDecimal.ZERO) <= 0) {
                cr.setStatus(com.neritech.saas.financeiro.domain.enums.StatusTitulo.PAGO);
                cr.setValorPendente(java.math.BigDecimal.ZERO);
            } else if (valorPago.compareTo(java.math.BigDecimal.ZERO) > 0) {
                cr.setStatus(com.neritech.saas.financeiro.domain.enums.StatusTitulo.PARCIALMENTE_PAGO);
            } else {
                cr.setStatus(com.neritech.saas.financeiro.domain.enums.StatusTitulo.ABERTO);
            }
            contasReceberRepository.save(cr);
        } else if (isVendaBalcao) {
            contasReceberService.create(os.getEmpresaId(), new com.neritech.saas.financeiro.dto.ContasReceberRequest(
                    "Venda Balcão " + os.getNumeroOS(),
                    os.getClienteId(),
                    null, // faturaId
                    java.time.LocalDate.now(), // dataEmissao
                    java.time.LocalDate.now(), // dataVencimento
                    dataRecebimento, // dataRecebimento
                    os.getValorTotal(), // valorOriginal
                    valorRecebido, // valorRecebido
                    java.math.BigDecimal.ZERO, // valorJuros
                    java.math.BigDecimal.ZERO, // valorMulta
                    os.getValorDesconto(), // valorDesconto
                    saldoDevedor, // saldoDevedor
                    statusTitulo,
                    com.neritech.saas.financeiro.domain.enums.TipoTitulo.VENDA_BALCAO,
                    os.getFormaPagamentoId(),
                    null, // contaBancariaId
                    null, // centroCustoId
                    null, // planoContasId
                    os.getNumeroOS(), // numeroTitulo
                    "Gerado automaticamente pela Venda Balcão " + os.getNumeroOS() // observacoes
            ));
        }

        // 3. Fatura (Para visualização de pagamentos no front-end)
        if (!isVendaBalcao && faturas.findByOrdemServicoIdAndEmpresaId(os.getId(), os.getEmpresaId()).isEmpty()) {
            faturaService.create(os.getEmpresaId(), new com.neritech.saas.financeiro.dto.FaturaRequest(
                    os.getNumeroOS(), // numeroFatura
                    os.getClienteId(),
                    os.getId(), // ordemServicoId
                    com.neritech.saas.financeiro.domain.enums.TipoFatura.SERVICO,
                    java.time.LocalDate.now(), // dataEmissao
                    java.time.LocalDate.now().plusDays(30), // dataVencimento
                    os.getValorDesconto(), // valorDescontos
                    os.getValorAcrescimo(), // valorAcrescimos
                    com.neritech.saas.financeiro.domain.enums.StatusFatura.ABERTA, // status
                    os.getFormaPagamentoId(), // formaPagamentoId
                    null, // condicaoPagamentoId
                    "Fatura gerada automaticamente pela Ordem de Serviço " + os.getNumeroOS(), // observacoes
                    null, // observacoesInternas
                    os.getValorServicos() != null ? os.getValorServicos() : java.math.BigDecimal.ZERO, // valorServicos
                    os.getValorProdutos() != null ? os.getValorProdutos() : java.math.BigDecimal.ZERO, // valorProdutos
                    os.getValorTotal() != null ? os.getValorTotal() : java.math.BigDecimal.ZERO, // valorTotal
                    new java.util.ArrayList<>() // itens
            ));
        }
    }

    public void enviarOrcamentoEmail(Long id, String emailDestino) {
        OrdemServico os = findOwned(id);

        // Buscar dados do cliente
        com.neritech.saas.cliente.domain.Cliente cliente = null;
        if (os.getClienteId() != null) {
            cliente = clienteRepository.findByIdScoped(os.getClienteId()).orElse(null);
        }

        // Se não foi passado um e-mail, tenta usar o do cliente
        String destinatario = (emailDestino != null && !emailDestino.isBlank())
                ? emailDestino
                : (cliente != null ? cliente.getEmail() : null);

        if (destinatario == null || destinatario.isBlank()) {
            throw new IllegalArgumentException("E-mail do destinatário não informado e cliente não possui e-mail cadastrado.");
        }

        String nomeCliente = cliente != null
                ? (cliente.getNomeCompleto() != null ? cliente.getNomeCompleto() : cliente.getRazaoSocial())
                : "Cliente";

        // Buscar itens
        List<ItemOSServico> servicos = itemOSServicoRepository.findByOrdemServicoId(id);
        List<ItemOSProduto> produtos = itemOSProdutoRepository.findByOrdemServicoId(id);

        // Montar HTML do e-mail
        StringBuilder html = new StringBuilder();
        html.append("<!DOCTYPE html><html lang='pt-BR'><head><meta charset='UTF-8'/><style>");
        html.append("body{font-family:Arial,sans-serif;background:#f4f6fa;margin:0;padding:20px;}");
        html.append(".container{max-width:640px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08);}");
        html.append(".header{background:linear-gradient(135deg,#1e3a8a,#3b82f6);padding:32px 24px;text-align:center;color:#fff;}");
        html.append(".header h1{margin:0;font-size:22px;letter-spacing:.5px;}");
        html.append(".header p{margin:6px 0 0;opacity:.85;font-size:14px;}");
        html.append(".badge{display:inline-block;background:rgba(255,255,255,.2);border-radius:20px;padding:4px 14px;font-size:13px;margin-top:10px;}");
        html.append(".content{padding:28px 24px;}");
        html.append(".section-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#6b7280;border-bottom:2px solid #f1f5f9;padding-bottom:8px;margin-bottom:14px;}");
        html.append(".info-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;}");
        html.append(".info-item label{font-size:11px;color:#9ca3af;display:block;margin-bottom:2px;}");
        html.append(".info-item span{font-size:14px;font-weight:600;color:#111827;}");
        html.append("table{width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13px;}");
        html.append("th{background:#f8fafc;color:#6b7280;font-size:10px;text-transform:uppercase;padding:8px 10px;text-align:left;border-bottom:1px solid #e5e7eb;}");
        html.append("td{padding:9px 10px;border-bottom:1px solid #f1f5f9;color:#374151;}");
        html.append(".total-row{background:#eff6ff;}");
        html.append(".total-row td{font-weight:700;font-size:15px;color:#1d4ed8;}");
        html.append(".obs-box{background:#f8fafc;border-left:4px solid #3b82f6;padding:14px;border-radius:4px;font-size:13px;color:#374151;margin-bottom:20px;}");
        html.append(".footer{background:#f8fafc;padding:20px 24px;text-align:center;font-size:12px;color:#9ca3af;}");
        html.append("</style></head><body>");
        html.append("<div class='container'>");

        // Cabeçalho
        String tipo = os.getTipoOS() != null && os.getTipoOS().name().equals("ORCAMENTO") ? "Orçamento" : "Ordem de Serviço";
        html.append("<div class='header'>");
        html.append("<h1>").append(tipo).append("</h1>");
        html.append("<p>Prezado(a) <strong>").append(nomeCliente).append("</strong>, segue abaixo o detalhamento do seu ").append(tipo.toLowerCase()).append(".</p>");
        html.append("<div class='badge'>#").append(os.getNumeroOS()).append("</div>");
        html.append("</div>");

        // Corpo
        html.append("<div class='content'>");

        // Informações gerais
        html.append("<p class='section-title'>Informações Gerais</p>");
        html.append("<div class='info-grid'>");
        html.append("<div class='info-item'><label>Nº ").append(tipo).append("</label><span>#").append(os.getNumeroOS()).append("</span></div>");
        html.append("<div class='info-item'><label>Cliente</label><span>").append(nomeCliente).append("</span></div>");
        if (os.getDataAbertura() != null) {
            html.append("<div class='info-item'><label>Data de Abertura</label><span>")
                .append(os.getDataAbertura().format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")))
                .append("</span></div>");
        }
        if (os.getDataPromessa() != null) {
            html.append("<div class='info-item'><label>Previsão de Entrega</label><span>")
                .append(os.getDataPromessa().format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")))
                .append("</span></div>");
        }
        html.append("</div>");

        // Serviços
        if (!servicos.isEmpty()) {
            html.append("<p class='section-title'>Serviços</p>");
            html.append("<table><tr><th>Descrição</th><th>Qtd</th><th>Valor Unit.</th><th>Total</th></tr>");
            for (ItemOSServico s : servicos) {
                html.append("<tr><td>").append(s.getDescricao() != null ? s.getDescricao() : "Serviço").append("</td>")
                    .append("<td>").append(s.getQuantidade() != null ? s.getQuantidade() : 1).append("</td>")
                    .append("<td>R$ ").append(s.getValorUnitario() != null ? String.format("%.2f", s.getValorUnitario()).replace('.', ',') : "0,00").append("</td>")
                    .append("<td>R$ ").append(s.getValorTotal() != null ? String.format("%.2f", s.getValorTotal()).replace('.', ',') : "0,00").append("</td></tr>");
            }
            html.append("</table>");
        }

        // Produtos
        if (!produtos.isEmpty()) {
            html.append("<p class='section-title'>Peças e Produtos</p>");
            html.append("<table><tr><th>Descrição</th><th>Qtd</th><th>Valor Unit.</th><th>Total</th></tr>");
            for (ItemOSProduto p : produtos) {
                html.append("<tr><td>").append(p.getDescricao() != null ? p.getDescricao() : "Produto").append("</td>")
                    .append("<td>").append(p.getQuantidade() != null ? p.getQuantidade() : 1).append("</td>")
                    .append("<td>R$ ").append(p.getValorUnitario() != null ? String.format("%.2f", p.getValorUnitario()).replace('.', ',') : "0,00").append("</td>")
                    .append("<td>R$ ").append(p.getValorTotal() != null ? String.format("%.2f", p.getValorTotal()).replace('.', ',') : "0,00").append("</td></tr>");
            }
            html.append("</table>");
        }

        // Total
        html.append("<table><tr class='total-row'><td colspan='3'><strong>VALOR TOTAL</strong></td>")
            .append("<td><strong>R$ ").append(os.getValorTotal() != null ? String.format("%.2f", os.getValorTotal()).replace('.', ',') : "0,00").append("</strong></td></tr></table>");

        // Observações para o cliente
        if (os.getObservacoesCliente() != null && !os.getObservacoesCliente().isBlank()) {
            html.append("<p class='section-title'>Observações</p>");
            html.append("<div class='obs-box'>").append(os.getObservacoesCliente()).append("</div>");
        }

        html.append("</div>"); // content

        // Rodapé
        html.append("<div class='footer'>");
        html.append("<p>Para dúvidas ou aprovação, entre em contato conosco.</p>");
        html.append("<p>Este e-mail foi gerado automaticamente. Por favor, não responda diretamente.</p>");
        html.append("</div>");

        html.append("</div></body></html>");

        String assunto = "[NeriTech Auto] " + tipo + " #" + os.getNumeroOS() + " — " + nomeCliente;
        emailSenderService.sendEmail(destinatario, assunto, html.toString());
    }

    public void delete(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        OrdemServico entity = repository.lockByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Ordem de Serviço não encontrada"));
        if (entity.getTipoOS() == com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO) {
            throw new IllegalStateException("Venda direta não pode ser excluída. Use o cancelamento para manter o histórico.");
        }
        if (terminal(entity.getStatus()) || Boolean.TRUE.equals(entity.getAprovadoCliente())
                || Boolean.TRUE.equals(entity.getNfeEmitida()) || possuiDependenciasDeExclusao(entity)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A ordem possui histórico operacional, financeiro ou fiscal e deve ser preservada.");
        }
        repository.delete(entity);
        repository.flush();
    }

    private boolean possuiDependenciasDeExclusao(OrdemServico ordem) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                select exists(select 1 from fin_faturas where ordem_servico_id=:id and empresa_id=:empresa)
                    or exists(select 1 from fin_pagamentos where ordem_servico_id=:id and empresa_id=:empresa)
                    or exists(select 1 from nfe_interna where ordem_servico_id=:id and empresa_id=:empresa)
                    or exists(select 1 from patio_atividades where ordem_servico_id=:id and empresa_id=:empresa)
                    or exists(select 1 from inspecoes_veiculos where ordem_servico_id=:id and empresa_id=:empresa)
                """, Map.of("id", ordem.getId(), "empresa", ordem.getEmpresaId()), Boolean.class));
    }

    private String gerarNumeroVenda(Long empresaId) {
        String numero;
        do {
            numero = "VD-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase();
        } while (repository.existsByEmpresaIdAndNumeroOS(empresaId, numero));
        return numero;
    }

    private void exigirVendaAberta(OrdemServico venda) {
        if (venda.getTipoOS() != com.neritech.saas.ordemservico.domain.enums.TipoOS.VENDA_PRODUTO) {
            throw new IllegalArgumentException("Este registro não é uma venda direta.");
        }
        if (venda.getSituacaoVenda() != com.neritech.saas.ordemservico.domain.enums.SituacaoVendaDireta.ABERTA) {
            throw new IllegalStateException("Somente vendas abertas podem ser alteradas ou autorizadas.");
        }
    }

    private ItemOSProduto criarItemVenda(ItemOSProdutoRequest request, OrdemServico venda, Long empresaId) {
        if (request.produtoId() == null) throw new IllegalArgumentException("Cada item deve selecionar um produto cadastrado.");
        if (request.quantidade() == null || request.quantidade().signum() <= 0) throw new IllegalArgumentException("A quantidade deve ser maior que zero.");
        if (request.valorUnitario() == null || request.valorUnitario().signum() < 0) throw new IllegalArgumentException("O valor unitário não pode ser negativo.");

        var produto = produtoRepository.findByIdAndEmpresaId(request.produtoId(), empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Produto não encontrado nesta empresa"));
        if (!Boolean.TRUE.equals(produto.getAtivo())) {
            throw new IllegalArgumentException("O produto selecionado está inativo.");
        }
        BigDecimal valorUnitario = request.valorUnitario();
        if (!temPermissao("perm_venda_alterar_valor_venda_item")
                && valorUnitario.compareTo(produto.getPrecoVenda()) != 0) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Seu perfil não pode alterar o preço de venda do catálogo.");
        }
        BigDecimal bruto = request.quantidade().multiply(valorUnitario).setScale(2, RoundingMode.HALF_UP);
        BigDecimal percentualSolicitado = request.descontoPercentual() == null
                ? BigDecimal.ZERO : request.descontoPercentual();
        if (percentualSolicitado.signum() < 0 || percentualSolicitado.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("O desconto percentual deve estar entre zero e 100.");
        }
        BigDecimal descontoCalculado = bruto.multiply(percentualSolicitado)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        BigDecimal desconto = request.descontoValor() == null ? descontoCalculado : request.descontoValor();
        if (desconto.signum() < 0 || desconto.compareTo(bruto) > 0) throw new IllegalArgumentException("O desconto deve estar entre zero e o valor do item.");
        if (request.descontoValor() != null && request.descontoPercentual() != null
                && desconto.subtract(descontoCalculado).abs().compareTo(new BigDecimal("0.01")) > 0) {
            throw new IllegalArgumentException("O valor e o percentual de desconto não correspondem.");
        }
        if (desconto.signum() > 0 && !temPermissao("perm_venda_alterar_valor_desconto_item")) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Seu perfil não pode aplicar desconto nesta venda.");
        }
        BigDecimal finalItem = bruto.subtract(desconto).setScale(2, RoundingMode.HALF_UP);
        BigDecimal custoTotal = (produto.getPrecoCusto() == null ? BigDecimal.ZERO : produto.getPrecoCusto())
                .multiply(request.quantidade()).setScale(2, RoundingMode.HALF_UP);
        if (finalItem.compareTo(custoTotal) < 0 && !temPermissao("perm_venda_vender_item_abaixo_margem_lucro")) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Seu perfil não pode vender o item abaixo do custo total.");
        }

        ItemOSProduto item = produtoMapper.toEntity(request);
        item.setOrdemServico(venda);
        item.setDescricao(produto.getNome());
        item.setValorUnitario(valorUnitario);
        item.setValorTotal(bruto);
        item.setDescontoValor(desconto);
        BigDecimal percentualEfetivo = bruto.signum() == 0 ? BigDecimal.ZERO
                : desconto.multiply(BigDecimal.valueOf(100)).divide(bruto, 2, RoundingMode.HALF_UP);
        item.setDescontoPercentual(percentualEfetivo);
        item.setValorFinal(finalItem);
        item.setPrecoCusto(produto.getPrecoCusto());
        item.setFornecedor(null);
        return item;
    }

    private void criarTituloVendaDireta(OrdemServico venda) {
        java.time.LocalDate hoje = java.time.LocalDate.now();
        contasReceberService.create(venda.getEmpresaId(), new com.neritech.saas.financeiro.dto.ContasReceberRequest(
                "Venda direta " + venda.getNumeroOS(), venda.getClienteId(), null, hoje, hoje, null,
                venda.getValorTotal(), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
                venda.getValorTotal(), com.neritech.saas.financeiro.domain.enums.StatusTitulo.ABERTO,
                com.neritech.saas.financeiro.domain.enums.TipoTitulo.VENDA_BALCAO, venda.getFormaPagamentoId(),
                null, null, null, venda.getNumeroOS(), "Gerado ao autorizar a venda direta.",
                "CLIENTE", null, null, BigDecimal.ZERO, BigDecimal.ZERO, null, null, null));
    }

    private OrdemServico findOwned(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Ordem de Serviço não encontrada"));
    }

    private void validateRelations(OrdemServicoRequest request, Long empresaId) {
        if (request.clienteId() != null && clienteRepository.findByIdScoped(request.clienteId()).isEmpty()) {
            throw new ResourceNotFoundException("Cliente não encontrado");
        }
        if (request.veiculoId() != null) {
            var veiculo = veiculoRepository.findByIdAndEmpresaId(request.veiculoId(), empresaId)
                    .orElseThrow(() -> new ResourceNotFoundException("Veículo não encontrado"));
            if (request.clienteId() == null || veiculo.getCliente() == null
                    || !request.clienteId().equals(veiculo.getCliente().getId())) {
                throw new ResourceNotFoundException("Veículo não encontrado");
            }
        }
    }

    private void validarFormaPagamento(Long formaPagamentoId, Long empresaId) {
        if (formaPagamentoId == null) return;
        boolean disponivel = formasPagamento.findByIdAndEmpresaId(formaPagamentoId, empresaId)
                .filter(forma -> Boolean.TRUE.equals(forma.getAtivo())).isPresent();
        if (!disponivel) throw new ResourceNotFoundException("Forma de pagamento ativa não encontrada nesta empresa");
    }

    private boolean temPermissao(String autoridade) {
        var autenticacao = SecurityContextHolder.getContext().getAuthentication();
        return autenticacao != null && autenticacao.getAuthorities().stream()
                .anyMatch(granted -> "ROLE_ADMIN".equals(granted.getAuthority())
                        || autoridade.equals(granted.getAuthority()));
    }

    private void validarIntervaloDatas(LocalDate de, LocalDate ate) {
        if (de != null && ate != null && de.isAfter(ate)) {
            throw new IllegalArgumentException("A data inicial deve ser anterior ou igual à data final.");
        }
    }

    private SituacaoVendaDireta parseSituacaoVenda(String situacao) {
        if (situacao == null || situacao.isBlank()) return null;
        try {
            return SituacaoVendaDireta.valueOf(situacao.strip().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Situação de venda direta inválida.");
        }
    }

    /**
     * Popula as coleções aninhadas (serviços, peças, fotos) no DTO de resposta.
     */
    private OrdemServicoResponse enrichResponse(OrdemServicoResponse response) {
        Long osId = response.id();

        // Buscar Serviços
        List<ItemOSServicoResponse> servicos = itemOSServicoRepository.findByOrdemServicoId(osId)
                .stream()
                .map(servicoMapper::toResponse)
                .collect(Collectors.toList());

        // Buscar Produtos (Peças)
        List<ItemOSProdutoResponse> produtos = itemOSProdutoRepository.findByOrdemServicoId(osId)
                .stream()
                .map(produtoMapper::toResponse)
                .collect(Collectors.toList());

        // Buscar Fotos
        List<FotoOSResponse> fotos = fotoOSRepository.findByOrdemServicoIdOrderByIdAsc(osId)
                .stream()
                .map(this::mapFotoToResponse)
                .collect(Collectors.toList());

        // Retornar nova instância do record com as listas populadas
        return new OrdemServicoResponse(
                response.id(), response.empresaId(), response.numeroOS(), response.clienteId(),
                response.veiculoId(), response.statusId(), response.tipoOS(), response.prioridade(),
                response.dataAbertura(), response.dataPromessa(), response.dataInicioExecucao(),
                response.dataFimExecucao(), response.dataEntrega(), response.quilometragemEntrada(),
                response.quilometragemSaida(), response.nivelCombustivelEntrada(), response.nivelCombustivelSaida(),
                response.consultorResponsavelId(), response.mecanicoResponsavelId(), response.equipeExecucao(),
                response.problemaRelatado(), response.solucaoAplicada(), response.observacoesInternas(),
                response.observacoesCliente(), response.comentarios(), response.valorServicos(), response.valorProdutos(),
                response.valorDesconto(), response.valorAcrescimo(), response.valorTotal(),
                response.formaPagamentoId(), response.condicaoPagamentoId(), response.valorEntrada(),
                response.valorFinanciado(), response.aprovadoCliente(), response.dataAprovacaoCliente(),
                response.metodoAprovacao(), response.garantiaDias(), response.dataVencimentoGarantia(),
                response.nfeEmitida(), response.numeroNFe(), response.notaAvaliacaoCliente(),
                response.tempoTotalExecucaoMinutos(), response.margemLucroRealizada(), response.dataCadastro(),
                response.dataAtualizacao(), response.versao(), response.nomeCliente(),
                response.placaVeiculo(), response.nomeVeiculo(), response.statusNome(), response.statusCor(),
                servicos, produtos, fotos, response.situacaoVenda()
        );
    }

    private FotoOSResponse mapFotoToResponse(FotoOS entity) {
        return new FotoOSResponse(
                entity.getId(),
                entity.getEmpresaId(),
                entity.getOrdemServicoId(),
                entity.getArquivoUrl(),
                entity.getContentType(),
                entity.getTamanho(),
                entity.getDescricao(),
                entity.getDataCadastro(),
                entity.getDataAtualizacao()
        );
    }
}
