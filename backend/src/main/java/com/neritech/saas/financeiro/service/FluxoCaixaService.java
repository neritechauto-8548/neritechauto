package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.*;
import com.neritech.saas.financeiro.dto.FluxoCaixaRequest;
import com.neritech.saas.financeiro.dto.FluxoCaixaResponse;
import com.neritech.saas.financeiro.dto.EstornoFluxoCaixaRequest;
import com.neritech.saas.financeiro.mapper.FluxoCaixaMapper;
import com.neritech.saas.financeiro.repository.*;
import com.neritech.saas.empresa.repository.DepartamentoContabioRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class FluxoCaixaService {

    private final FluxoCaixaRepository repository;
    private final ContaBancariaRepository contaBancariaRepository;
    private final DepartamentoContabioRepository departamentoContabioRepository;
    private final FluxoCaixaMapper mapper;
    private final ContasPagarRepository contasPagarRepository;
    private final ContasReceberRepository contasReceberRepository;
    private final FechamentoCaixaService fechamentoCaixaService;
    private final PlanoContaRepository planoContaRepository;
    private final TipoDocumentoFinanceiroRepository tipoDocumentoRepository;

    private FluxoCaixaResponse toResponseWithDates(FluxoCaixa entity) {
        return toResponseWithDates(entity, java.util.Collections.emptyMap(), java.util.Collections.emptyMap());
    }

    private FluxoCaixaResponse toResponseWithDates(FluxoCaixa entity,
            java.util.Map<Long, ContasPagar> cpMap,
            java.util.Map<Long, ContasReceber> crMap) {
        FluxoCaixaResponse dto = mapper.toResponse(entity);
        java.time.LocalDate dataVenc = null;
        java.time.LocalDate dataPag = null;

        if (dto.pagamentoId() != null) {
            var pg = cpMap.containsKey(dto.pagamentoId())
                    ? cpMap.get(dto.pagamentoId())
                    : contasPagarRepository.findById(dto.pagamentoId()).orElse(null);
            if (pg != null) {
                dataVenc = pg.getDataVencimento();
                dataPag = pg.getDataPagamento();
            }
        } else if (dto.recebimentoId() != null) {
            var rec = crMap.containsKey(dto.recebimentoId())
                    ? crMap.get(dto.recebimentoId())
                    : contasReceberRepository.findById(dto.recebimentoId()).orElse(null);
            if (rec != null) {
                dataVenc = rec.getDataVencimento();
                java.time.LocalDate dataRec = null;
                if (rec.getRecebimentos() != null && !rec.getRecebimentos().isEmpty()) {
                    dataRec = rec.getRecebimentos().get(rec.getRecebimentos().size() - 1).getDataRecebimento();
                }
                dataPag = dataRec;
            }
        }

        return new FluxoCaixaResponse(
                dto.id(),
                dto.empresaId(),
                dto.dataMovimento(),
                dto.descricao(),
                dto.tipoMovimentacao(),
                dto.valor(),
                dto.saldoAcumulado(),
                dto.contaBancariaId(),
                dto.contaBancariaNome(),
                dto.centroCustoId(),
                dto.centroCustoNome(),
                dto.planoContasId(),
                dto.planoContasNome(),
                dto.pagamentoId(),
                dto.recebimentoId(),
                dto.observacoes(),
                dto.createdAt(),
                dto.updatedAt(),
                dataVenc,
                dataPag,
                dto.formaPagamentoNome(),
                dto.tipoDocumentoId(), dto.tipoDocumentoNome(),
                dto.documentoNumero(), dto.tarifa(), dto.contaDestinoId(), dto.contaDestinoNome(), dto.estornoDeId(),
                dto.estornado(), dto.transferenciaId(), dto.funcionarioId(), dto.clienteId(), dto.fornecedorId(), dto.dataConciliacao());
    }

    @Transactional(readOnly = true)
    public Page<FluxoCaixaResponse> findAll(Long empresaId, Long contaBancariaId, Long centroCustoId,
            java.time.LocalDate dataInicio, java.time.LocalDate dataFim, Boolean includeClosed,
            Pageable pageable) {
        return findAll(empresaId, contaBancariaId, centroCustoId, dataInicio, dataFim, includeClosed, null, null, pageable);
    }

    @Transactional(readOnly = true)
    public Page<FluxoCaixaResponse> findAll(Long empresaId, Long contaBancariaId, Long centroCustoId,
            java.time.LocalDate dataInicio, java.time.LocalDate dataFim, Boolean includeClosed,
            String termo, com.neritech.saas.financeiro.domain.enums.TipoMovimentacao tipo, Pageable pageable) {
        org.springframework.data.jpa.domain.Specification<FluxoCaixa> spec = (root, query, cb) -> {
            if (query.getResultType() != Long.class && query.getResultType() != long.class) {
                root.fetch("contaBancaria", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("centroCusto", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("formaPagamento", jakarta.persistence.criteria.JoinType.LEFT);
            }
            return cb.equal(root.get("empresaId"), empresaId);
        };

        if (termo != null && !termo.isBlank()) {
            String filtro = "%" + termo.trim().toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("descricao")), filtro),
                    cb.like(cb.lower(root.get("documentoNumero")), filtro),
                    cb.like(cb.lower(root.get("categoria")), filtro)));
        }
        if (tipo != null) spec = spec.and((root, query, cb) -> cb.equal(root.get("tipoMovimentacao"), tipo));

        if (Boolean.TRUE.equals(includeClosed)) {
            // Se deseja incluir fechados (ex: buscando detalhamento de um caixa fechado
            // específico),
            // não limitamos a dataInicio pela data do último fechamento.
        } else {
            LocalDate ultimaDataFechamento = fechamentoCaixaService.getUltimaDataFechamento(empresaId);
            if (ultimaDataFechamento != null) {
                if (dataInicio == null || !dataInicio.isAfter(ultimaDataFechamento)) {
                    dataInicio = ultimaDataFechamento.plusDays(1);
                }
            }
        }

        if (contaBancariaId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("contaBancaria").get("id"), contaBancariaId));
        }
        if (centroCustoId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("centroCusto").get("id"), centroCustoId));
        }
        if (dataInicio != null) {
            LocalDate finalDataInicio = dataInicio;
            spec = spec
                    .and((root, query, cb) -> cb.greaterThanOrEqualTo(root.get("dataMovimentacao"), finalDataInicio));
        }
        if (dataFim != null) {
            spec = spec.and((root, query, cb) -> cb.lessThanOrEqualTo(root.get("dataMovimentacao"), dataFim));
        }

        Page<FluxoCaixa> page = repository.findAll(spec, pageable);

        java.util.Set<Long> pagamentoIds = page.getContent().stream()
                .filter(e -> e
                        .getTipoMovimentacao() == com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA)
                .map(FluxoCaixa::getDocumentoId)
                .filter(java.util.Objects::nonNull)
                .collect(java.util.stream.Collectors.toSet());

        java.util.Set<Long> recebimentoIds = page.getContent().stream()
                .filter(e -> e
                        .getTipoMovimentacao() == com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA)
                .map(FluxoCaixa::getDocumentoId)
                .filter(java.util.Objects::nonNull)
                .collect(java.util.stream.Collectors.toSet());

        java.util.Map<Long, ContasPagar> cpMap = new java.util.HashMap<>();
        if (!pagamentoIds.isEmpty()) {
            contasPagarRepository.findAllByIdsAndEmpresaId(pagamentoIds, empresaId)
                    .forEach(cp -> cpMap.put(cp.getId(), cp));
        }

        java.util.Map<Long, ContasReceber> crMap = new java.util.HashMap<>();
        if (!recebimentoIds.isEmpty()) {
            contasReceberRepository.findAllByIdsAndEmpresaId(recebimentoIds, empresaId)
                    .forEach(cr -> crMap.put(cr.getId(), cr));
        }

        return page.map(entity -> this.toResponseWithDates(entity, cpMap, crMap));
    }

    private void applyDefaults(FluxoCaixa entity, FluxoCaixaRequest request) {
        if (entity.getCategoria() == null || entity.getCategoria().isBlank()) {
            var tipo = request.tipoMovimentacao();
            String cat = tipo == com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA ? "RECEITA"
                    : tipo == com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA ? "DESPESA"
                            : "TRANSFERENCIA";
            entity.setCategoria(cat);
        }
        // Fix for JSONB column error: Ensure empty strings are converted to null
        if (entity.getAnexos() != null && (entity.getAnexos().isBlank() || "null".equals(entity.getAnexos()))) {
            entity.setAnexos(null);
        }
        if (entity.getDescricao() == null || entity.getDescricao().isBlank()) {
            entity.setDescricao("Movimento de caixa");
        }
        if (entity.getTipoMovimentacao() == null) {
            entity.setTipoMovimentacao(request.tipoMovimentacao());
        }
    }

    @Transactional(readOnly = true)
    public FluxoCaixaResponse findById(Long id, Long empresaId) {
        return repository.findByIdAndEmpresaId(id, empresaId)
                .map(this::toResponseWithDates)
                .orElseThrow(() -> new EntityNotFoundException("Lançamento de fluxo de caixa não encontrado"));
    }

    @Transactional
    public FluxoCaixaResponse create(Long empresaId, FluxoCaixaRequest request) {
        return create(empresaId, 1L, request);
    }

    @Transactional
    public FluxoCaixaResponse create(Long empresaId, Long usuarioId, FluxoCaixaRequest request) {
        java.time.LocalDate dataMov = request.dataMovimento() != null
                ? request.dataMovimento()
                : java.time.LocalDate.now();
        fechamentoCaixaService.validarCaixaAberto(empresaId, dataMov);

        FluxoCaixa entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setCriadoPor(usuarioId);
        entity.setUsuarioResponsavel(usuarioId);

        applyDefaults(entity, request);

        setRelationships(entity, request);

        if (request.tarifa() != null && request.tarifa().signum() < 0) {
            throw new IllegalArgumentException("A tarifa não pode ser negativa.");
        }

        if (request.contaDestinoId() != null) {
            if (request.contaBancariaId() == null || request.contaBancariaId().equals(request.contaDestinoId())) {
                throw new IllegalArgumentException("Selecione contas bancárias de origem e destino diferentes.");
            }
            if (request.valor().signum() <= 0) throw new IllegalArgumentException("O valor da transferência deve ser maior que zero.");
            entity.setCategoria("TRANSFERENCIA");
            entity.setTipoMovimentacao(com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA);
            entity = repository.save(entity);
            entity.setTransferenciaId(entity.getId());
            entity = repository.save(entity);

            FluxoCaixa entrada = new FluxoCaixa();
            entrada.setEmpresaId(empresaId); entrada.setCriadoPor(usuarioId); entrada.setUsuarioResponsavel(usuarioId);
            entrada.setTipoMovimentacao(com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA);
            entrada.setCategoria("TRANSFERENCIA"); entrada.setDescricao(entity.getDescricao()); entrada.setValor(entity.getValor());
            entrada.setDataMovimentacao(entity.getDataMovimentacao()); entrada.setDataCompetencia(entity.getDataCompetencia());
            entrada.setDataConciliacao(entity.getDataConciliacao());
            entrada.setDocumentoTipo(entity.getDocumentoTipo()); entrada.setDocumentoNumero(entity.getDocumentoNumero());
            entrada.setContaBancaria(entity.getContaDestino()); entrada.setContaDestino(entity.getContaBancaria());
            entrada.setCentroCusto(entity.getCentroCusto()); entrada.setPlanoContas(entity.getPlanoContas());
            entrada.setTipoDocumento(entity.getTipoDocumento()); entrada.setTarifa(entity.getTarifa());
            entrada.setObservacoes(entity.getObservacoes()); entrada.setTransferenciaId(entity.getId());
            repository.save(entrada);
            return toResponseWithDates(entity);
        }

        return toResponseWithDates(repository.save(entity));
    }

    @Transactional
    public FluxoCaixaResponse estornar(Long id, Long empresaId, Long usuarioId, EstornoFluxoCaixaRequest request) {
        FluxoCaixa original = repository.findByIdAndEmpresaIdAndEstornadoFalse(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Lançamento não encontrado ou já estornado."));
        fechamentoCaixaService.validarCaixaAberto(empresaId, request.dataEstorno());
        PlanoConta plano = planoContaRepository.findByIdAndEmpresaId(request.planoContasId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Plano de contas não encontrado para esta empresa."));
        java.util.List<FluxoCaixa> origem = original.getTransferenciaId() == null
                ? java.util.List.of(original)
                : repository.findByEmpresaIdAndTransferenciaId(empresaId, original.getTransferenciaId());
        if (origem.isEmpty()) origem = java.util.List.of(original);
        FluxoCaixa resposta = null;
        for (FluxoCaixa movimento : origem) {
            if (Boolean.TRUE.equals(movimento.getEstornado())) continue;
            FluxoCaixa reversao = new FluxoCaixa();
            reversao.setEmpresaId(empresaId); reversao.setCriadoPor(usuarioId); reversao.setUsuarioResponsavel(usuarioId);
            reversao.setEstornoDe(movimento); reversao.setCategoria("ESTORNO"); reversao.setSubcategoria(movimento.getCategoria());
            reversao.setDescricao("Estorno: " + movimento.getDescricao()); reversao.setValor(movimento.getValor());
            reversao.setDataMovimentacao(request.dataEstorno()); reversao.setDataCompetencia(request.dataEstorno());
            reversao.setDocumentoTipo(movimento.getDocumentoTipo()); reversao.setDocumentoNumero(movimento.getDocumentoNumero());
            reversao.setContaBancaria(movimento.getContaBancaria()); reversao.setContaDestino(movimento.getContaDestino()); reversao.setPlanoContas(plano);
            reversao.setTipoDocumento(movimento.getTipoDocumento()); reversao.setCentroCusto(movimento.getCentroCusto());
            reversao.setTarifa(movimento.getTarifa()); reversao.setTransferenciaId(movimento.getTransferenciaId());
            reversao.setTipoMovimentacao(movimento.getTipoMovimentacao() == com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA
                    ? com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA
                    : com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA);
            FluxoCaixa salva = repository.save(reversao);
            movimento.setEstornado(true); repository.save(movimento);
            if (movimento.getId().equals(original.getId())) resposta = salva;
        }
        if (resposta == null) throw new IllegalArgumentException("A transferência já foi estornada.");
        return toResponseWithDates(resposta);
    }

    @Transactional
    public FluxoCaixaResponse update(Long id, Long empresaId, FluxoCaixaRequest request) {
        FluxoCaixa entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Lançamento de fluxo de caixa não encontrado"));

        fechamentoCaixaService.validarCaixaAberto(empresaId, entity.getDataMovimentacao());
        if (request.dataMovimento() != null) {
            fechamentoCaixaService.validarCaixaAberto(empresaId, request.dataMovimento());
        }

        mapper.updateEntityFromDTO(request, entity);
        applyDefaults(entity, request);
        setRelationships(entity, request);

        return toResponseWithDates(repository.save(entity));
    }

    @Transactional
    public void delete(Long id, Long empresaId) {
        FluxoCaixa entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("LanÃ§amento de fluxo de caixa nÃ£o encontrado"));
        fechamentoCaixaService.validarCaixaAberto(empresaId, entity.getDataMovimentacao());
        repository.delete(entity);
    }

    private void setRelationships(FluxoCaixa entity, FluxoCaixaRequest request) {
        if (request.contaBancariaId() != null) {
            ContaBancaria contaBancaria = contaBancariaRepository.findByIdAndEmpresaId(request.contaBancariaId(), entity.getEmpresaId())
                    .orElseThrow(() -> new EntityNotFoundException("Conta bancária não encontrada para esta empresa."));
            entity.setContaBancaria(contaBancaria);
        }

        if (request.contaDestinoId() != null) {
            entity.setContaDestino(contaBancariaRepository.findByIdAndEmpresaId(request.contaDestinoId(), entity.getEmpresaId())
                    .orElseThrow(() -> new EntityNotFoundException("Conta de destino não encontrada para esta empresa.")));
        }

        if (request.centroCustoId() != null) {
            com.neritech.saas.empresa.domain.DepartamentoContabio depto = departamentoContabioRepository
                    .findByIdAndEmpresaId(request.centroCustoId(), entity.getEmpresaId())
                    .orElseThrow(() -> new EntityNotFoundException("Departamento não encontrado para esta empresa."));
            entity.setCentroCusto(depto);
        }

        if (request.planoContasId() != null) {
            entity.setPlanoContas(planoContaRepository.findByIdAndEmpresaId(request.planoContasId(), entity.getEmpresaId())
                    .orElseThrow(() -> new EntityNotFoundException("Plano de contas não encontrado para esta empresa.")));
        }
        if (request.tipoDocumentoId() != null) {
            entity.setTipoDocumento(tipoDocumentoRepository.findByIdAndEmpresaId(request.tipoDocumentoId(), entity.getEmpresaId())
                    .orElseThrow(() -> new EntityNotFoundException("Tipo de documento não encontrado para esta empresa.")));
        }
        if (request.tarifa() != null) entity.setTarifa(request.tarifa());
        if (request.dataConciliacao() != null) entity.setDataConciliacao(request.dataConciliacao().atStartOfDay());
        if (request.documentoTipo() != null) entity.setDocumentoTipo(request.documentoTipo());
        if (request.documentoNumero() != null) entity.setDocumentoNumero(request.documentoNumero());
        if (request.funcionarioId() != null) entity.setFuncionarioId(request.funcionarioId());
        if (request.clienteId() != null) entity.setClienteId(request.clienteId());
        if (request.fornecedorId() != null) entity.setFornecedorId(request.fornecedorId());

        // Note: pagamentoId and recebimentoId are stored as documentoId in FluxoCaixa
        // The service layer handles the logic to determine which ID to use
        if (request.pagamentoId() != null) {
            entity.setDocumentoId(request.pagamentoId());
        } else if (request.recebimentoId() != null) {
            entity.setDocumentoId(request.recebimentoId());
        }
    }
}
