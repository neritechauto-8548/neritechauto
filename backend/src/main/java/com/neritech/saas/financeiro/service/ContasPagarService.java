package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.*;
import com.neritech.saas.financeiro.domain.enums.StatusTitulo;
import com.neritech.saas.financeiro.dto.ContasPagarRequest;
import com.neritech.saas.financeiro.dto.ContasPagarResponse;
import com.neritech.saas.financeiro.dto.AgruparContasPagarRequest;
import com.neritech.saas.financeiro.dto.GerarParcelasContasPagarRequest;
import com.neritech.saas.financeiro.dto.AtribuirEtiquetaContaPagarRequest;
import com.neritech.saas.financeiro.mapper.ContasPagarMapper;
import com.neritech.saas.financeiro.repository.*;
import com.neritech.saas.empresa.repository.DepartamentoContabioRepository;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import com.neritech.saas.produtoServico.repository.FornecedorRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ContasPagarService {

    private final ContasPagarRepository repository;
    private final FormaPagamentoRepository formaPagamentoRepository;
    private final ContaBancariaRepository contaBancariaRepository;
    private final DepartamentoContabioRepository departamentoContabioRepository;
    private final PlanoContaRepository planoContaRepository;
    private final TipoDocumentoFinanceiroRepository tipoDocumentoRepository;
    private final FuncionarioRepository funcionarioRepository;
    private final FornecedorRepository fornecedorRepository;
    private final GrupoContasPagarRepository grupoRepository;
    private final JdbcTemplate jdbc;
    private final ContasPagarMapper mapper;
    private final FluxoCaixaRepository fluxoCaixaRepository;
    private final FechamentoCaixaService fechamentoCaixaService;

    @Transactional(readOnly = true)
    public Page<ContasPagarResponse> findAll(Long empresaId, Pageable pageable) {
        return repository.findByEmpresaId(empresaId, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<ContasPagarResponse> findAll(Long empresaId, LocalDate dataInicio, LocalDate dataFim, Pageable pageable) {
        Page<ContasPagar> contas;
        if (dataInicio == null && dataFim == null) {
            contas = repository.findByEmpresaId(empresaId, pageable);
        } else if (dataInicio == null) {
            contas = repository.findByEmpresaIdAndDataVencimentoLessThanEqual(empresaId, dataFim, pageable);
        } else if (dataFim == null) {
            contas = repository.findByEmpresaIdAndDataVencimentoGreaterThanEqual(empresaId, dataInicio, pageable);
        } else {
            contas = repository.findByEmpresaIdAndDataVencimentoBetween(empresaId, dataInicio, dataFim, pageable);
        }
        return contas
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ContasPagarResponse findById(Long id, Long empresaId) {
        return repository.findByIdAndEmpresaId(id, empresaId)
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Conta a pagar não encontrada"));
    }

    @Transactional
    public List<ContasPagarResponse> agrupar(Long empresaId, Long usuarioId, AgruparContasPagarRequest request) {
        var ids = request.contasIds().stream().filter(java.util.Objects::nonNull).distinct().toList();
        if (ids.size() < 2) throw new IllegalArgumentException("Selecione ao menos duas contas para agrupar");
        var contas = repository.findAllByIdsAndEmpresaId(ids, empresaId);
        if (contas.size() != ids.size()) throw new EntityNotFoundException("Uma ou mais contas não foram encontradas na empresa");
        if (contas.stream().anyMatch(c -> c.getGrupoId() != null)) throw new IllegalArgumentException("Uma ou mais contas já pertencem a um agrupamento");
        var grupo = new GrupoContasPagar();
        grupo.setEmpresaId(empresaId);
        grupo.setCriadoPor(usuarioId);
        grupo = grupoRepository.save(grupo);
        final Long grupoId = grupo.getId();
        contas.forEach(conta -> conta.setGrupoId(grupoId));
        return repository.saveAll(contas).stream().map(mapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<ContasPagarResponse> listarGrupo(Long grupoId, Long empresaId) {
        grupoRepository.findByIdAndEmpresaId(grupoId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Agrupamento não encontrado"));
        return repository.findByEmpresaIdAndGrupoId(empresaId, grupoId).stream().map(mapper::toResponse).toList();
    }

    @Transactional
    public ContasPagarResponse atribuirEtiqueta(Long id, Long empresaId, AtribuirEtiquetaContaPagarRequest request) {
        ContasPagar conta = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a pagar não encontrada"));
        if (request.etiquetaId() != null && !Boolean.TRUE.equals(jdbc.queryForObject(
                "select exists(select 1 from etiquetas_financeiras where id = ? and empresa_id = ?)",
                Boolean.class, request.etiquetaId(), empresaId))) {
            throw new EntityNotFoundException("Etiqueta financeira não encontrada na empresa");
        }
        conta.setEtiquetaId(request.etiquetaId());
        return mapper.toResponse(repository.save(conta));
    }

    @Transactional
    public ContasPagarResponse create(Long empresaId, ContasPagarRequest request) {
        return criarConta(empresaId, request, request.grupoId());
    }

    @Transactional
    public List<ContasPagarResponse> gerarParcelas(Long empresaId, Long usuarioId, GerarParcelasContasPagarRequest request) {
        List<ContasPagarRequest> parcelas = request.parcelas();
        if (parcelas.size() == 1) return List.of(criarConta(empresaId, parcelas.get(0), parcelas.get(0).grupoId()));
        GrupoContasPagar grupo = new GrupoContasPagar();
        grupo.setEmpresaId(empresaId);
        grupo.setCriadoPor(usuarioId);
        grupo = grupoRepository.save(grupo);
        Long grupoId = grupo.getId();
        return parcelas.stream().map(parcela -> criarConta(empresaId, parcela, grupoId)).toList();
    }

    private ContasPagarResponse criarConta(Long empresaId, ContasPagarRequest request, Long grupoId) {
        validarValorOriginal(request.valorOriginal());
        if (request.status() == StatusTitulo.PAGO) {
            fechamentoCaixaService.validarCaixaAberto(empresaId, request.dataPagamento() != null ? request.dataPagamento() : LocalDate.now());
        }

        ContasPagar entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setCriadoPor(1L); // TODO: Get from security context
        if (grupoId != null) grupoRepository.findByIdAndEmpresaId(grupoId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Agrupamento não encontrado na empresa"));
        entity.setGrupoId(grupoId);

        if (entity.getNumeroTitulo() == null || entity.getNumeroTitulo().isBlank()) {
            entity.setNumeroTitulo("CP-" + System.currentTimeMillis());
        }

        updateRelationships(entity, request, empresaId);

        ContasPagar saved = repository.save(entity);
        syncFluxoCaixa(saved);
        return mapper.toResponse(saved);
    }

    @Transactional
    public ContasPagarResponse update(Long id, Long empresaId, ContasPagarRequest request) {
        validarValorOriginal(request.valorOriginal());
        ContasPagar entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a pagar não encontrada"));

        if (entity.getStatus() == StatusTitulo.PAGO) {
            fechamentoCaixaService.validarCaixaAberto(empresaId, entity.getDataPagamento() != null ? entity.getDataPagamento() : LocalDate.now());
        }
        if (request.status() == StatusTitulo.PAGO) {
            fechamentoCaixaService.validarCaixaAberto(empresaId, request.dataPagamento() != null ? request.dataPagamento() : LocalDate.now());
        }

        mapper.updateEntityFromDTO(request, entity);
        updateRelationships(entity, request, empresaId);

        ContasPagar saved = repository.save(entity);
        syncFluxoCaixa(saved);
        return mapper.toResponse(saved);
    }

    private void validarValorOriginal(java.math.BigDecimal valor) {
        if (valor == null || valor.compareTo(new java.math.BigDecimal("0.01")) < 0) {
            throw new IllegalArgumentException("O valor original deve ser maior que zero.");
        }
    }

    @Transactional
    public ContasPagarResponse quitar(Long id, Long empresaId) {
        ContasPagar entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a pagar não encontrada"));
        if (entity.getStatus() == StatusTitulo.PAGO || entity.getStatus() == StatusTitulo.CANCELADO) {
            throw new IllegalStateException("A conta não está aberta para quitação.");
        }

        LocalDate dataPagamento = LocalDate.now();
        fechamentoCaixaService.validarCaixaAberto(empresaId, dataPagamento);
        java.math.BigDecimal valorPago = entity.getValorPago() == null
                ? java.math.BigDecimal.ZERO
                : entity.getValorPago();
        java.math.BigDecimal valorPendente = entity.getValorPendente() == null
                ? entity.getValorNominal().subtract(valorPago)
                : entity.getValorPendente();
        if (valorPendente.signum() <= 0) {
            throw new IllegalStateException("A conta não possui saldo pendente para quitação.");
        }

        entity.setValorPago(valorPago.add(valorPendente));
        entity.setValorPendente(java.math.BigDecimal.ZERO);
        entity.setDataPagamento(dataPagamento);
        entity.setStatus(StatusTitulo.PAGO);
        ContasPagar salva = repository.save(entity);
        syncFluxoCaixa(salva);
        return mapper.toResponse(salva);
    }

    @Transactional
    public void delete(Long id, Long empresaId) {
        ContasPagar entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a pagar não encontrada"));

        if (entity.getStatus() == StatusTitulo.PAGO
                || (entity.getValorPago() != null && entity.getValorPago().signum() > 0)) {
            throw new IllegalStateException("Uma conta com pagamento registrado não pode ser excluída; estorne o pagamento primeiro.");
        }

        fluxoCaixaRepository.findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(
                empresaId, id, com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA)
                .ifPresent(fluxoCaixaRepository::delete);

        repository.delete(entity);
    }

    private void syncFluxoCaixa(ContasPagar entity) {
        if (entity.getStatus() == StatusTitulo.PAGO) {
            FluxoCaixa fc = fluxoCaixaRepository.findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(
                    entity.getEmpresaId(), entity.getId(),
                    com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA).orElse(new FluxoCaixa());

            fc.setEmpresaId(entity.getEmpresaId());
            fc.setContaBancaria(entity.getContaBancaria());
            fc.setTipoMovimentacao(com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA);
            fc.setCategoria("DESPESA");
            fc.setDescricao(entity.getDescricao());
            fc.setValor(entity.getValorPago() != null && entity.getValorPago().compareTo(java.math.BigDecimal.ZERO) > 0
                    ? entity.getValorPago()
                    : entity.getValorNominal());
            fc.setDataMovimentacao(entity.getDataPagamento() != null ? entity.getDataPagamento() : LocalDate.now());
            fc.setDataCompetencia(entity.getDataEmissao());
            fc.setDocumentoTipo("PAGAMENTO");
            fc.setDocumentoId(entity.getId());
            fc.setCentroCusto(entity.getCentroCusto());
            fc.setFornecedorId(entity.getFornecedorId());
            fc.setFormaPagamento(entity.getFormaPagamento());
            fc.setUsuarioResponsavel(1L); // TODO: Get from security context
            fluxoCaixaRepository.save(fc);
        } else {
            fluxoCaixaRepository.findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(
                    entity.getEmpresaId(), entity.getId(),
                    com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA)
                    .ifPresent(fluxoCaixaRepository::delete);
        }
    }

    private void updateRelationships(ContasPagar entity, ContasPagarRequest request, Long empresaId) {
        String tipoFavorecido = request.tipoFavorecido() == null ? entity.getTipoFavorecido() : request.tipoFavorecido();
        if (!"FORNECEDOR".equals(tipoFavorecido) && !"FUNCIONARIO".equals(tipoFavorecido)) {
            throw new IllegalArgumentException("Tipo de favorecido inválido");
        }
        if ("FUNCIONARIO".equals(tipoFavorecido)) {
            if (request.funcionarioId() == null) throw new IllegalArgumentException("Funcionário é obrigatório");
            funcionarioRepository.findByIdAndEmpresaId(request.funcionarioId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Funcionário não encontrado na empresa"));
            entity.setFuncionarioId(request.funcionarioId());
            entity.setFornecedorId(null);
        } else if (request.tipoFavorecido() != null) {
            if (request.fornecedorId() == null) throw new IllegalArgumentException("Fornecedor é obrigatório");
            fornecedorRepository.findByIdAndEmpresaId(request.fornecedorId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Fornecedor não encontrado na empresa"));
            entity.setFornecedorId(request.fornecedorId());
            entity.setFuncionarioId(null);
        }
        if (request.tipoDocumentoId() != null) {
            tipoDocumentoRepository.findByIdAndEmpresaId(request.tipoDocumentoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Tipo de documento não encontrado na empresa"));
        }
        if (request.etiquetaId() != null && !Boolean.TRUE.equals(jdbc.queryForObject(
                "select exists(select 1 from etiquetas_financeiras where id = ? and empresa_id = ?)",
                Boolean.class, request.etiquetaId(), empresaId))) {
            throw new EntityNotFoundException("Etiqueta financeira não encontrada na empresa");
        }

        if (request.formaPagamentoId() != null) {
            FormaPagamento forma = formaPagamentoRepository.findByIdAndEmpresaId(request.formaPagamentoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Forma de pagamento nÃ£o encontrada"));
            entity.setFormaPagamento(forma);
        } else {
            entity.setFormaPagamento(null);
        }

        if (request.contaBancariaId() != null) {
            ContaBancaria conta = contaBancariaRepository.findByIdAndEmpresaId(request.contaBancariaId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Conta bancÃ¡ria nÃ£o encontrada"));
            entity.setContaBancaria(conta);
        } else {
            entity.setContaBancaria(null);
        }

        if (request.centroCustoId() != null) {
            com.neritech.saas.empresa.domain.DepartamentoContabio depto = departamentoContabioRepository
                    .findByIdAndEmpresaId(request.centroCustoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Departamento não encontrado na empresa"));
            entity.setCentroCusto(depto);
        } else {
            entity.setCentroCusto(null);
        }

        if (request.planoContasId() != null) {
            PlanoConta plano = planoContaRepository.findByIdAndEmpresaId(request.planoContasId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Plano de contas não encontrado na empresa"));
            entity.setPlanoContas(plano);
        } else {
            entity.setPlanoContas(null);
        }
    }
}
