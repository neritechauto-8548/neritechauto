package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.*;
import com.neritech.saas.financeiro.dto.ContasReceberRequest;
import com.neritech.saas.financeiro.dto.ContasReceberResponse;
import com.neritech.saas.financeiro.dto.DashboardFinanceiroDTO;
import com.neritech.saas.financeiro.domain.enums.StatusTitulo;
import com.neritech.saas.financeiro.mapper.ContasReceberMapper;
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
public class ContasReceberService {

    private final ContasReceberRepository repository;
    private final FormaPagamentoRepository formaPagamentoRepository;
    private final ContaBancariaRepository contaBancariaRepository;
    private final DepartamentoContabioRepository departamentoContabioRepository;
    private final PlanoContaRepository planoContaRepository;
    private final ContasReceberMapper mapper;
    private final FluxoCaixaRepository fluxoCaixaRepository;
    private final FechamentoCaixaService fechamentoCaixaService;
    private final com.neritech.saas.empresa.repository.SeguradoraRepository seguradoraRepository;
    private final TipoDocumentoFinanceiroRepository tipoDocumentoRepository;
    private final GrupoContasReceberRepository grupoRepository;
    private final ObservacaoContaReceberRepository observacaoRepository;
    private final com.neritech.saas.cliente.repository.ClienteRepository clienteRepository;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    @Transactional(readOnly = true)
    public Page<ContasReceberResponse> findAll(
            Long empresaId,
            String termo,
            java.time.LocalDate dataInicio,
            java.time.LocalDate dataFim,
            String status,
            Long contaBancariaId,
            Long centroCustoId,
            Long planoContasId,
            Long formaPagamentoId,
            Pageable pageable) {
        
        org.springframework.data.jpa.domain.Specification<ContasReceber> spec = (root, query, cb) -> {
            if (query.getResultType() != Long.class && query.getResultType() != long.class) {
                root.fetch("formaPagamento", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("contaBancaria", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("centroCusto", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("planoContas", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("cliente", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("seguradora", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("tipoDocumento", jakarta.persistence.criteria.JoinType.LEFT);
            }
            return cb.equal(root.get("empresaId"), empresaId);
        };

        if (termo != null && !termo.trim().isEmpty()) {
            String pattern = "%" + termo.trim().toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                cb.like(cb.lower(root.get("descricao")), pattern),
                cb.like(cb.lower(root.get("numeroTitulo")), pattern)
            ));
        }

        if (dataInicio != null) {
            spec = spec.and((root, query, cb) -> cb.greaterThanOrEqualTo(root.get("dataVencimento"), dataInicio));
        }
        if (dataFim != null) {
            spec = spec.and((root, query, cb) -> cb.lessThanOrEqualTo(root.get("dataVencimento"), dataFim));
        }

        if (status != null && !status.trim().isEmpty()) {
            switch (status) {
                case "Todas Quitado":
                case "Receita Quitado":
                    spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), StatusTitulo.PAGO));
                    break;
                case "Todas Aberto":
                case "Receita Aberto":
                    spec = spec.and((root, query, cb) -> cb.and(
                        cb.notEqual(root.get("status"), StatusTitulo.PAGO),
                        cb.notEqual(root.get("status"), StatusTitulo.CANCELADO)
                    ));
                    break;
                case "Transferencias":
                    spec = spec.and((root, query, cb) -> {
                        String transPattern = "%transferência%";
                        return cb.or(
                            cb.like(cb.lower(root.get("descricao")), transPattern),
                            cb.like(cb.lower(root.get("observacoes")), transPattern)
                        );
                    });
                    break;
                default:
                    try {
                        StatusTitulo enumStatus = StatusTitulo.valueOf(status);
                        spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), enumStatus));
                    } catch (IllegalArgumentException e) {
                        // Ignorar se não for um status válido
                    }
                    break;
            }
        }

        if (contaBancariaId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("contaBancaria").get("id"), contaBancariaId));
        }
        if (centroCustoId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("centroCusto").get("id"), centroCustoId));
        }
        if (planoContasId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("planoContas").get("id"), planoContasId));
        }
        if (formaPagamentoId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("formaPagamento").get("id"), formaPagamentoId));
        }

        return repository.findAll(spec, pageable).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ContasReceberResponse findById(Long id, Long empresaId) {
        return repository.findByIdAndEmpresaId(id, empresaId)
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Conta a receber nÃ£o encontrada"));
    }

    @Transactional
    public ContasReceberResponse create(Long empresaId, ContasReceberRequest request) {
        validarValorOriginal(request.valorOriginal());
        if (request.status() == StatusTitulo.PAGO) {
            fechamentoCaixaService.validarCaixaAberto(empresaId, request.dataRecebimento() != null ? request.dataRecebimento() : LocalDate.now());
        }

        ContasReceber entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setCriadoPor(1L); // TODO: Get from security context
        if (entity.getStatus() == null) entity.setStatus(StatusTitulo.ABERTO);
        if (entity.getValorPendente() == null) entity.setValorPendente(entity.getValorNominal().subtract(entity.getValorPago() == null ? java.math.BigDecimal.ZERO : entity.getValorPago()));

        if (entity.getNumeroTitulo() == null || entity.getNumeroTitulo().isBlank()) {
            entity.setNumeroTitulo("CR-" + System.currentTimeMillis());
        }

        updateRelationships(entity, request, empresaId);

        if (entity.getStatus() == StatusTitulo.PAGO && (entity.getRecebimentos() == null || entity.getRecebimentos().isEmpty())) {
            RecebimentoTitulo recebimento = new RecebimentoTitulo();
            recebimento.setEmpresaId(empresaId); recebimento.setContaReceber(entity);
            recebimento.setDataRecebimento(request.dataRecebimento() == null ? LocalDate.now() : request.dataRecebimento());
            recebimento.setValorRecebido(request.valorRecebido() == null ? entity.getValorNominal() : request.valorRecebido());
            recebimento.setValorJuros(request.valorJuros() == null ? java.math.BigDecimal.ZERO : request.valorJuros());
            recebimento.setValorMulta(request.valorMulta() == null ? java.math.BigDecimal.ZERO : request.valorMulta());
            recebimento.setValorDesconto(request.valorDesconto() == null ? java.math.BigDecimal.ZERO : request.valorDesconto());
            recebimento.setFormaPagamento(entity.getFormaPagamento()); recebimento.setContaBancaria(entity.getContaBancaria());
            entity.getRecebimentos().add(recebimento); entity.setValorPendente(java.math.BigDecimal.ZERO);
        }

        ContasReceber saved = repository.save(entity);
        syncFluxoCaixa(saved);
        return mapper.toResponse(saved);
    }

    @Transactional
    public java.util.List<ContasReceberResponse> createParcelas(Long empresaId, java.util.List<ContasReceberRequest> requests) {
        if (requests == null || requests.isEmpty() || requests.size() > 120) {
            throw new IllegalArgumentException("Informe entre 1 e 120 parcelas.");
        }
        GrupoContasReceber grupo = new GrupoContasReceber();
        grupo.setEmpresaId(empresaId);
        grupo.setTipoGrupo("PARCELAMENTO");
        grupo = grupoRepository.save(grupo);
        java.util.List<ContasReceberResponse> resultados = new java.util.ArrayList<>();
        for (ContasReceberRequest request : requests) {
            ContasReceberResponse criada = create(empresaId, request);
            ContasReceber entity = repository.findByIdAndEmpresaId(criada.id(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Parcela recém-criada não encontrada"));
            entity.setGrupo(grupo);
            resultados.add(mapper.toResponse(repository.save(entity)));
        }
        return resultados;
    }

    @Transactional
    public ContasReceberResponse update(Long id, Long empresaId, ContasReceberRequest request) {
        validarValorOriginal(request.valorOriginal());
        ContasReceber entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a receber não encontrada"));

        if (entity.getStatus() == StatusTitulo.PAGO
                || (entity.getValorPago() != null && entity.getValorPago().signum() > 0)
                || (entity.getRecebimentos() != null && !entity.getRecebimentos().isEmpty())) {
            throw new IllegalStateException("Uma conta com recebimento registrado não pode ser alterada; estorne o recebimento primeiro.");
        }
        if (request.status() == StatusTitulo.PAGO) {
            fechamentoCaixaService.validarCaixaAberto(empresaId, request.dataRecebimento() != null ? request.dataRecebimento() : LocalDate.now());
        }

        mapper.updateEntityFromDTO(request, entity);
        updateRelationships(entity, request, empresaId);

        // Se o status for PAGO e ainda não houver recebimentos cadastrados, criamos um recebimento correspondente
        if (entity.getStatus() == StatusTitulo.PAGO && (entity.getRecebimentos() == null || entity.getRecebimentos().isEmpty())) {
            if (entity.getRecebimentos() == null) {
                entity.setRecebimentos(new java.util.ArrayList<>());
            }
            RecebimentoTitulo rec = new RecebimentoTitulo();
            rec.setContaReceber(entity);
            rec.setDataRecebimento(request.dataRecebimento() != null ? request.dataRecebimento() : LocalDate.now());
            rec.setValorRecebido(request.valorRecebido() != null ? request.valorRecebido() : entity.getValorNominal());
            rec.setValorJuros(request.valorJuros() != null ? request.valorJuros() : java.math.BigDecimal.ZERO);
            rec.setValorMulta(request.valorMulta() != null ? request.valorMulta() : java.math.BigDecimal.ZERO);
            rec.setValorDesconto(request.valorDesconto() != null ? request.valorDesconto() : java.math.BigDecimal.ZERO);
            rec.setEmpresaId(empresaId);
            rec.setFormaPagamento(entity.getFormaPagamento());
            rec.setContaBancaria(entity.getContaBancaria());
            entity.getRecebimentos().add(rec);
            
            // Garantir que valorPago e valorPendente estão atualizados
            entity.setValorPago(rec.getValorRecebido());
            entity.setValorPendente(java.math.BigDecimal.ZERO);
        }

        ContasReceber saved = repository.save(entity);
        syncFluxoCaixa(saved);
        return mapper.toResponse(saved);
    }

    private void validarValorOriginal(java.math.BigDecimal valor) {
        if (valor == null || valor.compareTo(new java.math.BigDecimal("0.01")) < 0) {
            throw new IllegalArgumentException("O valor original deve ser maior que zero.");
        }
    }

    @Transactional(readOnly = true)
    public DashboardFinanceiroDTO getDashboard(Long empresaId) {
        java.util.List<ContasReceber> contas = repository.findByEmpresaId(empresaId);
        
        LocalDate hoje = LocalDate.now();
        LocalDate inicioMes = hoje.withDayOfMonth(1);
        LocalDate fimMes = hoje.withDayOfMonth(hoje.lengthOfMonth());
        
        // Filtrar cancelados
        java.util.List<ContasReceber> activeContas = contas.stream()
                .filter(c -> c.getStatus() != StatusTitulo.CANCELADO)
                .toList();
                
        java.math.BigDecimal totalAReceber = activeContas.stream()
                .filter(c -> c.getStatus() != StatusTitulo.PAGO)
                .map(c -> c.getValorNominal().subtract(c.getValorPago() != null ? c.getValorPago() : java.math.BigDecimal.ZERO))
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
                
        java.math.BigDecimal recebidoHoje = activeContas.stream()
                .filter(c -> c.getStatus() == StatusTitulo.PAGO)
                .flatMap(c -> {
                    if (c.getRecebimentos() == null || c.getRecebimentos().isEmpty()) {
                        LocalDate dataAt = c.getDataAtualizacao() != null ? c.getDataAtualizacao().toLocalDate() : null;
                        if (hoje.equals(dataAt)) {
                            return java.util.stream.Stream.of(c.getValorPago());
                        }
                        return java.util.stream.Stream.empty();
                    }
                    return c.getRecebimentos().stream()
                            .filter(r -> hoje.equals(r.getDataRecebimento()))
                            .map(RecebimentoTitulo::getValorRecebido);
                })
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
                
        java.math.BigDecimal atrasados = activeContas.stream()
                .filter(c -> c.getStatus() != StatusTitulo.PAGO && c.getDataVencimento().isBefore(hoje))
                .map(c -> c.getValorNominal().subtract(c.getValorPago() != null ? c.getValorPago() : java.math.BigDecimal.ZERO))
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
                
        long count = activeContas.size();
        java.math.BigDecimal ticketMedio = count > 0 
                ? activeContas.stream()
                        .map(ContasReceber::getValorNominal)
                        .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add)
                        .divide(java.math.BigDecimal.valueOf(count), 2, java.math.RoundingMode.HALF_UP)
                : java.math.BigDecimal.ZERO;
                
        java.math.BigDecimal recebimentosPrevistosMes = activeContas.stream()
                .filter(c -> c.getStatus() != StatusTitulo.PAGO 
                          && !c.getDataVencimento().isBefore(inicioMes) 
                          && !c.getDataVencimento().isAfter(fimMes))
                .map(c -> c.getValorNominal().subtract(c.getValorPago() != null ? c.getValorPago() : java.math.BigDecimal.ZERO))
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
                
        long vencendoHoje = activeContas.stream()
                .filter(c -> c.getStatus() != StatusTitulo.PAGO && hoje.equals(c.getDataVencimento()))
                .count();
                
        java.math.BigDecimal totalGeral = totalAReceber.add(
                activeContas.stream()
                        .filter(c -> c.getStatus() == StatusTitulo.PAGO)
                        .map(c -> c.getValorPago() != null ? c.getValorPago() : java.math.BigDecimal.ZERO)
                        .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add)
        );
        java.math.BigDecimal inadimplencia = totalGeral.compareTo(java.math.BigDecimal.ZERO) > 0 
                ? atrasados.multiply(java.math.BigDecimal.valueOf(100)).divide(totalGeral, 2, java.math.RoundingMode.HALF_UP)
                : java.math.BigDecimal.ZERO;
                
        return DashboardFinanceiroDTO.builder()
                .totalAReceber(totalAReceber)
                .recebidoHoje(recebidoHoje)
                .atrasados(atrasados)
                .ticketMedio(ticketMedio)
                .recebimentosPrevistosMes(recebimentosPrevistosMes)
                .contasVencendoHoje((int) vencendoHoje)
                .inadimplencia(inadimplencia)
                .build();
    }

    @Transactional
    public ContasReceberResponse desfazerQuitacao(Long id, Long empresaId) {
        ContasReceber entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a receber não encontrada"));

        if (entity.getStatus() != StatusTitulo.PAGO) {
            throw new IllegalStateException("Apenas títulos pagos podem ter a quitação desfeita.");
        }

        java.time.LocalDate dataRec = null;
        if (entity.getRecebimentos() != null && !entity.getRecebimentos().isEmpty()) {
            dataRec = entity.getRecebimentos().get(entity.getRecebimentos().size() - 1).getDataRecebimento();
        }
        fechamentoCaixaService.validarCaixaAberto(empresaId, dataRec != null ? dataRec : LocalDate.now());

        LocalDate hoje = LocalDate.now();
        if (entity.getDataVencimento().isBefore(hoje)) {
            entity.setStatus(StatusTitulo.VENCIDO);
        } else {
            entity.setStatus(StatusTitulo.ABERTO);
        }

        entity.setValorPago(java.math.BigDecimal.ZERO);
        entity.setValorPendente(entity.getValorNominal());
        entity.setValorJuros(java.math.BigDecimal.ZERO);
        entity.setValorMulta(java.math.BigDecimal.ZERO);
        entity.setValorDesconto(java.math.BigDecimal.ZERO);

        if (entity.getRecebimentos() != null) {
            entity.getRecebimentos().clear();
        }

        ContasReceber saved = repository.save(entity);
        syncFluxoCaixa(saved);
        return mapper.toResponse(saved);
    }

    @Transactional
    public ContasReceberResponse registrarRecebimento(Long id, Long empresaId, ContasReceberRequest request) {
        ContasReceber entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a receber não encontrada"));
        if (entity.getStatus() == StatusTitulo.PAGO || entity.getStatus() == StatusTitulo.CANCELADO)
            throw new IllegalStateException("A conta não está aberta para recebimento.");
        java.math.BigDecimal recebido = request.valorRecebido();
        if (recebido == null || recebido.signum() <= 0) throw new IllegalArgumentException("Informe um valor de recebimento válido.");
        LocalDate data = request.dataRecebimento() == null ? LocalDate.now() : request.dataRecebimento();
        fechamentoCaixaService.validarCaixaAberto(empresaId, data);
        updateRelationships(entity, request, empresaId);
        java.math.BigDecimal pendenteAtual = entity.getValorPendente() == null
                ? entity.getValorNominal().subtract(entity.getValorPago() == null ? java.math.BigDecimal.ZERO : entity.getValorPago())
                : entity.getValorPendente();
        java.math.BigDecimal juros = request.valorJuros() == null ? java.math.BigDecimal.ZERO : request.valorJuros();
        java.math.BigDecimal multa = request.valorMulta() == null ? java.math.BigDecimal.ZERO : request.valorMulta();
        java.math.BigDecimal desconto = request.valorDesconto() == null ? java.math.BigDecimal.ZERO : request.valorDesconto();
        java.math.BigDecimal principalPago = recebido.subtract(juros).subtract(multa).add(desconto);
        if (principalPago.signum() <= 0 || principalPago.compareTo(pendenteAtual) > 0) throw new IllegalArgumentException("O valor recebido não pode superar o saldo pendente.");
        RecebimentoTitulo lancamento = new RecebimentoTitulo();
        lancamento.setEmpresaId(empresaId); lancamento.setContaReceber(entity); lancamento.setDataRecebimento(data);
        lancamento.setValorRecebido(recebido); lancamento.setValorJuros(juros);
        lancamento.setValorMulta(multa); lancamento.setValorDesconto(desconto);
        lancamento.setFormaPagamento(entity.getFormaPagamento()); lancamento.setContaBancaria(entity.getContaBancaria());
        entity.getRecebimentos().add(lancamento);
        java.math.BigDecimal pagoTotal = (entity.getValorPago() == null ? java.math.BigDecimal.ZERO : entity.getValorPago()).add(recebido);
        java.math.BigDecimal novoPendente = pendenteAtual.subtract(principalPago);
        entity.setValorPago(pagoTotal);
        entity.setValorPendente(novoPendente);
        if (request.dataVencimentoNovaParcela() != null && novoPendente.signum() > 0) {
            entity.setValorNominal(pagoTotal); entity.setValorPendente(java.math.BigDecimal.ZERO); entity.setStatus(StatusTitulo.PAGO);
            ContasReceber restante = new ContasReceber();
            restante.setEmpresaId(empresaId); restante.setTipoFavorecido(entity.getTipoFavorecido()); restante.setClienteId(entity.getClienteId());
            restante.setSeguradora(entity.getSeguradora()); restante.setDescricao("1ª parcela - Valor restante");
            restante.setNumeroTitulo(entity.getNumeroTitulo() + "-R"); restante.setNumeroDocumento(entity.getNumeroDocumento());
            restante.setTipoDocumento(entity.getTipoDocumento()); restante.setDataEmissao(data); restante.setDataVencimento(request.dataVencimentoNovaParcela());
            restante.setValorNominal(novoPendente); restante.setValorPendente(novoPendente); restante.setValorPago(java.math.BigDecimal.ZERO);
            restante.setValorAcrescimoDesconto(entity.getValorAcrescimoDesconto()); restante.setValorTarifa(entity.getValorTarifa());
            restante.setStatus(StatusTitulo.ABERTO); restante.setTipoTitulo(entity.getTipoTitulo()); restante.setFormaPagamento(entity.getFormaPagamento());
            restante.setContaBancaria(entity.getContaBancaria()); restante.setCentroCusto(entity.getCentroCusto()); restante.setPlanoContas(entity.getPlanoContas());
            restante.setGrupo(entity.getGrupo()); restante.setEtiquetaId(entity.getEtiquetaId()); restante.setObservacoes(entity.getObservacoes());
            repository.save(restante);
        } else {
            entity.setStatus(novoPendente.signum() == 0 ? StatusTitulo.PAGO : StatusTitulo.ABERTO);
        }
        ContasReceber saved = repository.save(entity);
        syncFluxoCaixa(saved);
        return mapper.toResponse(saved);
    }

    @Transactional
    public java.util.List<ContasReceberResponse> agrupar(Long empresaId, java.util.List<Long> ids) {
        if (ids == null || ids.size() < 2) throw new IllegalArgumentException("Selecione pelo menos duas contas.");
        java.util.List<ContasReceber> selecionadas = repository.findAllByIdsAndEmpresaId(ids, empresaId);
        if (selecionadas.size() != ids.stream().distinct().count()) throw new EntityNotFoundException("Uma ou mais contas não foram encontradas.");
        boolean compatíveis = selecionadas.stream().allMatch(c -> c.getStatus() != StatusTitulo.PAGO && c.getStatus() != StatusTitulo.CANCELADO
                && java.util.Objects.equals(c.getClienteId(), selecionadas.get(0).getClienteId())
                && java.util.Objects.equals(c.getSeguradora() == null ? null : c.getSeguradora().getId(), selecionadas.get(0).getSeguradora() == null ? null : selecionadas.get(0).getSeguradora().getId()));
        if (!compatíveis) throw new IllegalArgumentException("As contas selecionadas devem pertencer ao mesmo cliente ou seguradora e estar abertas.");
        GrupoContasReceber grupo = new GrupoContasReceber(); grupo.setEmpresaId(empresaId); grupo.setTipoGrupo("AGRUPAMENTO");
        grupo = grupoRepository.save(grupo);
        java.util.List<ContasReceberResponse> result = new java.util.ArrayList<>();
        for (ContasReceber conta : selecionadas) { conta.setGrupo(grupo); result.add(mapper.toResponse(repository.save(conta))); }
        return result;
    }

    @Transactional(readOnly = true)
    public java.util.List<ContasReceberResponse> listarGrupo(Long empresaId, Long id) {
        ContasReceber conta = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a receber não encontrada"));
        if (conta.getGrupo() == null) return java.util.List.of();
        return repository.findByGrupo_IdAndEmpresaId(conta.getGrupo().getId(), empresaId).stream().map(mapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public java.util.List<com.neritech.saas.financeiro.dto.ObservacaoContaReceberResponse> listarObservacoes(Long empresaId, Long id) {
        if (!repository.existsByIdAndEmpresaId(id, empresaId)) throw new EntityNotFoundException("Conta a receber não encontrada");
        return observacaoRepository.findByEmpresaIdAndConta_IdOrderByDataCadastroAsc(empresaId, id).stream()
                .map(o -> new com.neritech.saas.financeiro.dto.ObservacaoContaReceberResponse(o.getId(), o.getTexto(), o.getDataCadastro())).toList();
    }

    @Transactional
    public com.neritech.saas.financeiro.dto.ObservacaoContaReceberResponse adicionarObservacao(Long empresaId, Long id, String texto) {
        ContasReceber conta = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a receber não encontrada"));
        if (texto == null || texto.isBlank()) throw new IllegalArgumentException("Escreva uma observação.");
        ObservacaoContaReceber observacao = new ObservacaoContaReceber();
        observacao.setEmpresaId(empresaId); observacao.setConta(conta); observacao.setTexto(texto.trim());
        ObservacaoContaReceber salva = observacaoRepository.save(observacao);
        return new com.neritech.saas.financeiro.dto.ObservacaoContaReceberResponse(salva.getId(), salva.getTexto(), salva.getDataCadastro());
    }

    @Transactional
    public void delete(Long id, Long empresaId) {
        ContasReceber entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a receber não encontrada"));

        boolean possuiValorRecebido = entity.getValorPago() != null && entity.getValorPago().signum() > 0;
        boolean possuiHistoricoRecebimento = entity.getRecebimentos() != null && !entity.getRecebimentos().isEmpty();
        if (entity.getStatus() == StatusTitulo.PAGO || possuiValorRecebido || possuiHistoricoRecebimento) {
            throw new IllegalStateException("Uma conta com recebimento registrado não pode ser excluída; estorne o recebimento primeiro.");
        }
        
        fluxoCaixaRepository.findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(
            empresaId, id, com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA
        ).ifPresent(fluxoCaixaRepository::delete);

        repository.delete(entity);
    }

    @Transactional
    public void cancelarVendaDireta(String numeroTitulo, Long empresaId) {
        ContasReceber titulo = repository.findByEmpresaIdAndNumeroTitulo(empresaId, numeroTitulo)
                .orElseThrow(() -> new EntityNotFoundException("Título da venda direta não encontrado"));
        if (titulo.getStatus() == StatusTitulo.PAGO
                || (titulo.getValorPago() != null && titulo.getValorPago().signum() > 0)) {
            throw new IllegalStateException("Um título com recebimento não pode ser cancelado sem estorno financeiro.");
        }
        titulo.setStatus(StatusTitulo.CANCELADO);
        titulo.setValorPendente(java.math.BigDecimal.ZERO);
        repository.save(titulo);
        syncFluxoCaixa(titulo);
    }

    public void syncFluxoCaixa(ContasReceber entity) {
        if (entity.getStatus() == StatusTitulo.PAGO) {
            FluxoCaixa fc = fluxoCaixaRepository.findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(
                entity.getEmpresaId(), entity.getId(), com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA
            ).orElse(new FluxoCaixa());

            fc.setEmpresaId(entity.getEmpresaId());
            fc.setContaBancaria(entity.getContaBancaria());
            fc.setTipoMovimentacao(com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA);
            fc.setCategoria("RECEITA");
            fc.setDescricao(entity.getDescricao());
            fc.setValor(entity.getValorPago() != null && entity.getValorPago().compareTo(java.math.BigDecimal.ZERO) > 0 
                ? entity.getValorPago() : entity.getValorNominal());
            java.time.LocalDate dataRec = null;
            if (entity.getRecebimentos() != null && !entity.getRecebimentos().isEmpty()) {
                dataRec = entity.getRecebimentos().get(entity.getRecebimentos().size() - 1).getDataRecebimento();
            }
            fc.setDataMovimentacao(dataRec != null ? dataRec : LocalDate.now());
            fc.setDataCompetencia(entity.getDataEmissao());
            fc.setDocumentoTipo("RECEBIMENTO");
            fc.setDocumentoId(entity.getId());
            fc.setCentroCusto(entity.getCentroCusto());
            fc.setClienteId(entity.getClienteId());
            fc.setFormaPagamento(entity.getFormaPagamento());
            fc.setUsuarioResponsavel(1L); // TODO: Get from security context
            fluxoCaixaRepository.save(fc);
        } else {
            fluxoCaixaRepository.findByEmpresaIdAndDocumentoIdAndTipoMovimentacao(
                entity.getEmpresaId(), entity.getId(), com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA
            ).ifPresent(fluxoCaixaRepository::delete);
        }
    }

    private void updateRelationships(ContasReceber entity, ContasReceberRequest request, Long empresaId) {
        if ("SEGURADORA".equals(request.tipoFavorecido())) {
            if (request.seguradoraId() == null) throw new IllegalArgumentException("Selecione uma seguradora.");
            var seguradora = seguradoraRepository.findByIdAndEmpresaId(request.seguradoraId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Seguradora não encontrada"));
            boolean vinculoExistente = entity.getSeguradora() != null
                    && java.util.Objects.equals(entity.getSeguradora().getId(), seguradora.getId());
            if (!Boolean.TRUE.equals(seguradora.getAtivo()) && !vinculoExistente) {
                throw new IllegalArgumentException("Selecione uma seguradora ativa.");
            }
            entity.setSeguradora(seguradora);
            entity.setClienteId(null);
        } else {
            entity.setSeguradora(null);
            if (request.clienteId() == null
                    && request.tipoTitulo() == com.neritech.saas.financeiro.domain.enums.TipoTitulo.VENDA_BALCAO) {
                entity.setClienteId(null);
            } else {
                if (request.clienteId() == null) throw new IllegalArgumentException("Selecione um cliente.");
                Long clienteId = request.clienteId();
                clienteRepository.findByIdAndEmpresaId(clienteId, empresaId)
                        .orElseThrow(() -> new EntityNotFoundException("Cliente não encontrado para esta empresa"));
                entity.setClienteId(clienteId);
            }
        }

        if (request.tipoDocumentoId() != null) {
            entity.setTipoDocumento(tipoDocumentoRepository.findByIdAndEmpresaId(request.tipoDocumentoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Tipo de documento não encontrado")));
        } else {
            entity.setTipoDocumento(null);
        }

        if (request.etiquetaId() != null && !Boolean.TRUE.equals(jdbc.queryForObject(
                "select exists(select 1 from etiquetas_financeiras where id=? and empresa_id=?)",
                Boolean.class, request.etiquetaId(), empresaId))) {
            throw new EntityNotFoundException("Etiqueta financeira não encontrada para esta empresa");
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
            com.neritech.saas.empresa.domain.DepartamentoContabio depto = departamentoContabioRepository.findByIdAndEmpresaId(request.centroCustoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Departamento não encontrado"));
            entity.setCentroCusto(depto);
        } else {
            entity.setCentroCusto(null);
        }

        if (request.planoContasId() != null) {
            PlanoConta plano = planoContaRepository.findByIdAndEmpresaId(request.planoContasId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Plano de contas nÃ£o encontrado"));
            entity.setPlanoContas(plano);
        } else {
            entity.setPlanoContas(null);
        }
    }
}
