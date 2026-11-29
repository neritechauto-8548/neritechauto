package com.neritech.saas.financeiro.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.financeiro.domain.ComissaoFuncionario;
import com.neritech.saas.financeiro.domain.ContasPagar;
import com.neritech.saas.financeiro.domain.enums.TipoTitulo;
import com.neritech.saas.financeiro.domain.enums.StatusTitulo;
import com.neritech.saas.financeiro.repository.ContasPagarRepository;
import com.neritech.saas.financeiro.repository.PlanoContaRepository;
import com.neritech.saas.financeiro.domain.enums.StatusFatura;
import com.neritech.saas.financeiro.dto.ComissaoFuncionarioRequest;
import com.neritech.saas.financeiro.dto.ComissaoFuncionarioResponse;
import com.neritech.saas.financeiro.mapper.ComissaoFuncionarioMapper;
import com.neritech.saas.financeiro.repository.ComissaoFuncionarioRepository;
import com.neritech.saas.financeiro.repository.FaturaRepository;
import com.neritech.saas.financeiro.repository.ItemFaturaRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import jakarta.persistence.criteria.JoinType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ComissaoFuncionarioService {
    private final ComissaoFuncionarioRepository repository;
    private final FuncionarioRepository funcionarioRepository;
    private final FaturaRepository faturaRepository;
    private final ItemFaturaRepository itemFaturaRepository;
    private final ComissaoFuncionarioMapper mapper;
    private final UsuarioRepository usuarios;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final ContasPagarRepository contasPagar;
    private final PlanoContaRepository planosContas;

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Comissão não encontrada");
    }
    private ComissaoFuncionario owned(Long id, long tenant) {
        return repository.findById(id).filter(c -> tenant == c.getEmpresaId()).orElseThrow(this::notFound);
    }
    private ComissaoFuncionario locked(Long id, long tenant) {
        return repository.findOwnedForUpdate(id, tenant).orElseThrow(this::notFound);
    }
    private long actor(long tenant) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        return (auth == null ? java.util.Optional.<com.neritech.saas.gestaoUsuarios.domain.Usuario>empty()
                : usuarios.findByEmailIgnoreCaseAndEmpresaId(auth.getName(), tenant))
                .orElseThrow(() -> new org.springframework.security.access.AccessDeniedException("Autor não autorizado"))
                .getId();
    }
    private void audit(long tenant, long id, long userId, String operation, Map<String, ?> fields) {
        try {
            jdbc.update("""
                insert into logs_alteracoes (empresa_id,tabela_afetada,registro_id,operacao,campos_alterados,
                valores_novos,usuario_responsavel,contexto_operacao,data_alteracao)
                values (?,'fin_comissoes_funcionarios',?,?,?,?,?,'FIN-007',current_timestamp)
                """, tenant, id, operation, json.writeValueAsString(fields.keySet()),
                json.writeValueAsString(fields), userId);
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            throw new IllegalStateException("Falha ao auditar comissão", ex);
        }
    }
    private void validarPaginacao(Pageable pageable) {
        if (!java.util.List.of(20, 50, 100).contains(pageable.getPageSize()) || pageable.getPageNumber() < 0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
    }

    @Transactional(readOnly = true)
    public Page<ComissaoFuncionarioResponse> findAll(Long empresaId, Pageable pageable) {
        return findAllByEmpresa(empresaId, pageable);
    }

    @Transactional(readOnly = true)
    public Page<ComissaoFuncionarioResponse> findAllByEmpresa(Long empresaId, Pageable pageable) {
        return listar(empresaId, null, null, null, null, null, null, pageable);
    }

    @Transactional(readOnly = true)
    public Page<ComissaoFuncionarioResponse> listar(Long empresaId, String nome, Long funcionarioId,
            Long ordemServicoId, Boolean paga, LocalDate inicio, LocalDate fim, Pageable pageable) {
        return listar(empresaId, nome, funcionarioId, ordemServicoId, paga, inicio, fim, null, null, null, pageable);
    }

    @Transactional(readOnly = true)
    public Page<ComissaoFuncionarioResponse> listar(Long empresaId, String nome, Long funcionarioId,
            Long ordemServicoId, Boolean paga, LocalDate inicio, LocalDate fim,
            String cliente, String placa, String numeroOs, Pageable pageable) {
        long tenant = TenantAccess.require(empresaId);
        validarPaginacao(pageable);
        return repository.findAll(filtros(tenant, nome, funcionarioId, ordemServicoId, paga,
                inicio, fim, cliente, placa, numeroOs), pageable).map(this::resposta);
    }

    public record DadosRelatorio(Long funcionarioId, String funcionarioNome, java.math.BigDecimal valor,
                                 String tipo, boolean possuiItemDaOs) {}

    @Transactional(readOnly = true)
    public List<DadosRelatorio> dadosRelatorio(String nome, Long funcionarioId, Boolean paga,
            LocalDate inicio, LocalDate fim, String cliente, String placa, String numeroOs) {
        var spec = filtros(TenantAccess.requireCurrent(), nome, funcionarioId, null, paga,
                inicio, fim, cliente, placa, numeroOs);
        return repository.findAll(spec, Sort.by("funcionario.nomeCompleto", "id")).stream()
                .filter(c -> c.getFuncionario() != null)
                .map(c -> new DadosRelatorio(c.getFuncionario().getId(), c.getFuncionario().getNomeCompleto(),
                        c.getValorComissao(), c.getTipoComissao() == null ? null : c.getTipoComissao().name(),
                        c.getOrdemServicoId() != null && c.getItemFatura() != null))
                .toList();
    }

    private Specification<ComissaoFuncionario> filtros(long tenant, String nome, Long funcionarioId,
            Long ordemServicoId, Boolean paga, LocalDate inicio, LocalDate fim,
            String cliente, String placa, String numeroOs) {
        if (inicio != null && fim != null && inicio.isAfter(fim))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Período inválido");
        if (nome != null && nome.length() > 120)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Busca muito extensa");
        String q = nome == null ? "" : nome.trim().toLowerCase().replace("!", "!!")
                .replace("%", "!%").replace("_", "!_");
        final java.util.List<Long> osFiltradas;
        if (cliente != null && !cliente.isBlank() || placa != null && !placa.isBlank()
                || numeroOs != null && !numeroOs.isBlank()) {
            if (cliente != null && cliente.length() > 150 || placa != null && placa.length() > 10
                    || numeroOs != null && numeroOs.length() > 20)
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"Filtro de cliente/placa muito extenso");
            var sql = new StringBuilder("""
                select os.id from ordens_servico os
                left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id
                left join cliente cl on cl.id=os.cliente_id and cl.empresa_id=os.empresa_id
                where os.empresa_id=?
                """);
            var args = new ArrayList<Object>();
            args.add(tenant);
            if (cliente != null && !cliente.isBlank()) {
                sql.append(" and lower(cl.nome_completo) like ? escape '!' ");
                args.add("%" + cliente.trim().toLowerCase().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%");
            }
            if (placa != null && !placa.isBlank()) {
                sql.append(" and upper(v.placa) like ? escape '!' ");
                args.add("%" + placa.trim().toUpperCase().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%");
            }
            if (numeroOs != null && !numeroOs.isBlank()) {
                sql.append(" and upper(os.numero_os) like ? escape '!' ");
                args.add("%" + numeroOs.trim().toUpperCase().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%");
            }
            osFiltradas = jdbc.queryForList(sql.toString(), Long.class, args.toArray());
            if (osFiltradas.isEmpty()) return (root, query, cb) -> cb.disjunction();
        } else osFiltradas = null;
        return (root, query, cb) -> {
            var rules = new ArrayList<jakarta.persistence.criteria.Predicate>();
            rules.add(cb.equal(root.get("empresaId"), tenant));
            if (!q.isBlank()) {
                rules.add(cb.like(cb.lower(root.join("funcionario", JoinType.LEFT).get("nomeCompleto")),
                        "%" + q + "%", '!'));
            }
            if (funcionarioId != null) rules.add(cb.equal(root.get("funcionario").get("id"), funcionarioId));
            if (ordemServicoId != null) rules.add(cb.equal(root.get("ordemServicoId"), ordemServicoId));
            if (paga != null) rules.add(cb.equal(root.get("paga"), paga));
            if (osFiltradas != null) rules.add(root.get("ordemServicoId").in(osFiltradas));
            if (inicio != null) rules.add(cb.greaterThanOrEqualTo(root.get("dataCompetencia"), inicio));
            if (fim != null) rules.add(cb.lessThanOrEqualTo(root.get("dataCompetencia"), fim));
            return cb.and(rules.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
    }

    public record PlanoQuitacao(Long id, String codigo, String nome) {}

    @Transactional(readOnly = true)
    public List<PlanoQuitacao> planosParaQuitacao(Long empresaId) {
        long tenant = TenantAccess.require(empresaId);
        return planosContas.findByEmpresaIdAndAtivoTrueAndAceitaLancamentoTrueOrderByCodigoAsc(tenant).stream()
                .map(plano -> new PlanoQuitacao(plano.getId(), plano.getCodigo(), plano.getNome()))
                .toList();
    }

    private record ContextoOs(String numero, String placa, String cliente, java.time.LocalDateTime autorizacao,
            java.time.LocalDateTime fechamento, String situacao, BigDecimal valorTotal) {}

    private ComissaoFuncionarioResponse resposta(ComissaoFuncionario entidade) {
        var base = mapper.toResponse(entidade);
        record EmpresaResumo(String nome, String cnpj) {}
        EmpresaResumo empresa = jdbc.queryForObject(
            "select coalesce(nullif(nome_fantasia,''),razao_social),cnpj from empresa where id=?",
            (rs,linha)->new EmpresaResumo(rs.getString(1),rs.getString(2)),entidade.getEmpresaId());
        ContextoOs contexto = null;
        if (entidade.getOrdemServicoId() != null) {
            var resultados = jdbc.query("""
                select os.numero_os,v.placa,cl.nome_completo,os.data_aprovacao_cliente,
                       case when st.finaliza_os = true then os.data_entrega else null end as data_fechamento,
                       st.nome, os.valor_total
                from ordens_servico os
                left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id
                left join cliente cl on cl.id=os.cliente_id and cl.empresa_id=os.empresa_id
                left join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id
                where os.id=? and os.empresa_id=?
                """,(rs,n)->new ContextoOs(rs.getString(1),rs.getString(2),rs.getString(3),
                    rs.getTimestamp(4)==null?null:rs.getTimestamp(4).toLocalDateTime(),
                    rs.getTimestamp(5)==null?null:rs.getTimestamp(5).toLocalDateTime(),
                    rs.getString(6),rs.getBigDecimal(7)),entidade.getOrdemServicoId(),entidade.getEmpresaId());
            if (!resultados.isEmpty()) contexto = resultados.get(0);
        }
        BigDecimal valorLiquido = contexto == null ? null : contexto.valorTotal();
        if (entidade.getFatura() != null) {
            valorLiquido = entidade.getFatura().getValorTotal();
        }
        if (entidade.getItemFatura() != null) {
            valorLiquido = entidade.getItemFatura().getValorLiquido();
        }
        return new ComissaoFuncionarioResponse(base.id(),base.empresaId(),base.funcionarioId(),
            base.funcionarioNome(),base.faturaId(),base.faturaNumero(),base.ordemServicoId(),
            base.itemFaturaId(),base.itemFaturaDescricao(),base.dataReferencia(),base.valorBase(),
            base.percentualComissao(),base.valorComissao(),base.tipoComissao(),base.pago(),
            base.dataPagamento(),base.observacoes(),base.createdAt(),base.updatedAt(),base.aprovado(),
            contexto==null?null:contexto.placa(),contexto==null?null:contexto.cliente(),
            empresa==null?null:empresa.nome(),
            contexto==null?null:contexto.autorizacao(),contexto==null?null:contexto.fechamento(),
            valorLiquido,contexto==null?null:contexto.numero(),
            contexto==null?null:contexto.situacao(),empresa==null?null:empresa.cnpj());
    }

    @Transactional(readOnly = true)
    public ComissaoFuncionarioResponse findById(Long id, Long empresaId) {
        return resposta(owned(id, TenantAccess.require(empresaId)));
    }

    @Transactional
    public ComissaoFuncionarioResponse create(Long empresaId, ComissaoFuncionarioRequest request) {
        long tenant = TenantAccess.require(empresaId);
        long autor = actor(tenant);
        ComissaoFuncionario entity = mapper.toEntity(request);
        entity.setEmpresaId(tenant);
        entity.setCriadoPor(autor);
        entity.setPaga(false); // pagamento é registrado exclusivamente pela transição auditada
        entity.setDataPagamento(null);
        entity.setValorPago(null);
        vincular(entity, request, tenant);
        entity = repository.saveAndFlush(entity);
        audit(tenant, entity.getId(), autor, "INSERT", Map.of("valorComissao", entity.getValorComissao()));
        return resposta(entity);
    }

    private void vincular(ComissaoFuncionario entity, ComissaoFuncionarioRequest request, long tenant) {
        if (request.funcionarioId() != null) {
            entity.setFuncionario(funcionarioRepository.findByIdAndEmpresaId(request.funcionarioId(), tenant)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Funcionário não encontrado")));
        }
        if (request.faturaId() != null) {
            entity.setFatura(faturaRepository.findByIdAndEmpresaId(request.faturaId(), tenant)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Fatura não encontrada")));
        } else entity.setFatura(null);
        if (request.itemFaturaId() != null) {
            var item = itemFaturaRepository.findById(request.itemFaturaId())
                    .filter(i -> i.getFatura() != null && tenant == i.getFatura().getEmpresaId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Item da fatura não encontrado"));
            if (request.faturaId() == null || !request.faturaId().equals(item.getFatura().getId()))
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Item não pertence à fatura selecionada");
            entity.setItemFatura(item);
        } else entity.setItemFatura(null);
    }

    @Transactional
    public ComissaoFuncionarioResponse update(Long id, Long empresaId, ComissaoFuncionarioRequest request) {
        long tenant = TenantAccess.require(empresaId);
        ComissaoFuncionario entity = locked(id, tenant);
        if (Boolean.TRUE.equals(entity.getPaga()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Estorne a quitação antes de alterar a comissão");
        if (entity.getDataAprovacao() != null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Comissão já aprovada; revisão precisa de fluxo próprio");
        long autor = actor(tenant);
        mapper.updateEntityFromDTO(request, entity);
        entity.setPaga(false);
        vincular(entity, request, tenant);
        entity = repository.saveAndFlush(entity);
        audit(tenant, id, autor, "UPDATE", Map.of("valorComissao", entity.getValorComissao()));
        return resposta(entity);
    }

    @Transactional
    public void delete(Long id, Long empresaId) {
        TenantAccess.require(empresaId);
        owned(id, empresaId);
        throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Comissões não podem ser excluídas fisicamente; utilize o processo auditado de revisão");
    }

    @Transactional
    public ComissaoFuncionarioResponse aprovar(Long id, Long empresaId) {
        long tenant = TenantAccess.require(empresaId);
        var entity = locked(id, tenant);
        if (Boolean.TRUE.equals(entity.getPaga()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Comissão já quitada");
        if (entity.getDataAprovacao() != null) return resposta(entity);
        if (entity.getValorComissao() == null || entity.getValorComissao().signum() < 0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Valor de comissão inválido");
        long autor = actor(tenant);
        entity.setAprovadaPor(autor);
        entity.setDataAprovacao(LocalDateTime.now());
        entity = repository.saveAndFlush(entity);
        audit(tenant, id, autor, "UPDATE", Map.of("aprovada", true));
        return resposta(entity);
    }

    /**
     * Aprovação e quitação operacional em uma transação única.
     * A fatura ainda precisa estar integralmente paga, quando vinculada.
     */
    @Transactional
    public ComissaoFuncionarioResponse processarQuitacao(Long id, Long empresaId, LocalDate data,
            String observacao, boolean gerarContaPagar, Long planoContaId,
            TipoTitulo tipoDocumento, boolean liquidarContaPagar) {
        long tenant = TenantAccess.require(empresaId);
        var entidade = locked(id, tenant);
        if (entidade.getDataAprovacao() == null) aprovar(id, empresaId);
        return quitar(id, empresaId, data, observacao, gerarContaPagar,
                planoContaId, tipoDocumento, liquidarContaPagar);
    }

    @Transactional
    public java.util.List<ComissaoFuncionarioResponse> quitarLote(Long empresaId,
            java.util.List<Long> ids, LocalDate data, String observacao,
            boolean gerarContaPagar, Long planoContaId,
            TipoTitulo tipoDocumento, boolean liquidarContaPagar) {
        TenantAccess.require(empresaId);
        if (ids == null || ids.isEmpty() || ids.size() > 50 || ids.stream().anyMatch(java.util.Objects::isNull)
                || ids.stream().distinct().count() != ids.size()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Selecione de 1 a 50 comissões distintas");
        }
        if (liquidarContaPagar)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Liquidação financeira exige pagamento confirmado no caixa/banco");
        var resultados = new java.util.ArrayList<ComissaoFuncionarioResponse>();
        for (Long id : ids.stream().sorted().toList()) {
            resultados.add(processarQuitacao(id,empresaId,data,observacao,
                gerarContaPagar,planoContaId,tipoDocumento,false));
        }
        return resultados;
    }

    @Transactional
    public ComissaoFuncionarioResponse quitar(Long id, Long empresaId, LocalDate data, String observacao) {
        return quitar(id, empresaId, data, observacao, false, null, null, false);
    }

    @Transactional
    public ComissaoFuncionarioResponse quitar(Long id, Long empresaId, LocalDate data, String observacao,
            boolean gerarContaPagar, Long planoContaId, TipoTitulo tipoDocumento, boolean liquidarContaPagar) {
        if (liquidarContaPagar)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Liquidação financeira depende de pagamento confirmado no caixa/banco; não é possível simular");
        if (gerarContaPagar && (planoContaId == null || tipoDocumento == null))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Plano de contas e tipo de documento são obrigatórios");
        if (!gerarContaPagar && (planoContaId != null || tipoDocumento != null))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Dados financeiros somente podem ser enviados ao gerar conta a pagar");
        long tenant = TenantAccess.require(empresaId);
        var entity = locked(id, tenant);
        if (Boolean.TRUE.equals(entity.getPaga()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Comissão já quitada");
        if (entity.getDataAprovacao() == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "É necessário aprovar a comissão antes de quitá-la");
        if (entity.getFatura() != null && entity.getFatura().getStatus() != StatusFatura.PAGA)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A fatura vinculada não possui recebimento integral confirmado");
        if (data == null || data.isAfter(LocalDate.now()))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe data de pagamento válida");
        if (observacao != null && observacao.length() > 2000)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Observação muito extensa");
        long autor = actor(tenant);
        entity.setPaga(true);
        entity.setDataPagamento(data);
        entity.setValorPago(entity.getValorComissao());
        if (observacao != null && !observacao.isBlank()) entity.setObservacoes(observacao.trim());
        entity = repository.saveAndFlush(entity);
        if (gerarContaPagar) {
            var plano = planosContas.findById(planoContaId)
                    .filter(p -> p.getEmpresaId().equals(tenant)
                            && Boolean.TRUE.equals(p.getAtivo())
                            && Boolean.TRUE.equals(p.getAceitaLancamento()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Plano de contas não disponível na empresa"));
            var vinculos = jdbc.queryForList("""
                select ativa from fin_comissao_conta_pagar where empresa_id=? and comissao_id=?
                """, Boolean.class, tenant, id);
            if (vinculos.contains(true))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Conta a pagar desta comissão já existe");
            Long vinculoId = jdbc.queryForObject("select nextval('fin_comissao_conta_pagar_id_seq')", Long.class);
            String numeroOriginal = "COM-" + tenant + "-" + id;
            var titulo = new ContasPagar();
            titulo.setEmpresaId(tenant);
            titulo.setCriadoPor(autor);
            titulo.setNumeroTitulo(vinculos.isEmpty() && numeroOriginal.length() <= 30
                    ? numeroOriginal : "COM-L-" + vinculoId);
            titulo.setDescricao("Comissão de funcionário - registro " + id);
            titulo.setNumeroDocumento("COM-" + id);
            titulo.setTipoTitulo(tipoDocumento);
            titulo.setDataEmissao(data);
            titulo.setDataVencimento(data);
            titulo.setValorNominal(entity.getValorComissao());
            titulo.setValorPendente(entity.getValorComissao());
            titulo.setValorPago(java.math.BigDecimal.ZERO);
            titulo.setStatus(StatusTitulo.ABERTO);
            titulo.setPlanoContas(plano);
            titulo.setObservacoes(observacao);
            titulo = contasPagar.saveAndFlush(titulo);
            jdbc.update("insert into fin_comissao_conta_pagar (id,empresa_id,comissao_id,conta_pagar_id) values (?,?,?,?)",
                    vinculoId, tenant, id, titulo.getId());
            audit(tenant,id,autor,"INSERT",Map.of("contaPagarId",titulo.getId(),"situacao","ABERTO"));
        }
        audit(tenant, id, autor, "UPDATE", Map.of("paga", true, "dataPagamento", data.toString()));
        return resposta(entity);
    }

    @Transactional
    public ComissaoFuncionarioResponse estornar(Long id, Long empresaId) {
        long tenant = TenantAccess.require(empresaId);
        var entity = locked(id, tenant);
        if (!Boolean.TRUE.equals(entity.getPaga()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Comissão não está quitada");
        long autor = actor(tenant);
        var vinculadas = jdbc.queryForList("""
            select conta_pagar_id from fin_comissao_conta_pagar where empresa_id=? and comissao_id=? and ativa
            """, Long.class, tenant, id);
        for (var contaId : vinculadas) {
            var conta = contasPagar.findByIdAndEmpresaId(contaId,tenant)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,"Conta vinculada não localizada"));
            if (conta.getStatus() != StatusTitulo.ABERTO || conta.getValorPago().signum() > 0)
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Conta a pagar já movimentada; regularize a reversão financeira antes do estorno");
            conta.setStatus(StatusTitulo.CANCELADO);
            conta.setValorPendente(java.math.BigDecimal.ZERO);
            contasPagar.saveAndFlush(conta);
            jdbc.update("""
                update fin_comissao_conta_pagar set ativa=false
                where empresa_id=? and comissao_id=? and conta_pagar_id=?
                """, tenant, id, contaId);
            audit(tenant,id,autor,"UPDATE",Map.of("contaPagarId",contaId,"situacao","CANCELADO"));
        }
        entity.setPaga(false);
        entity.setDataPagamento(null);
        entity.setValorPago(null);
        entity = repository.saveAndFlush(entity);
        audit(tenant, id, autor, "UPDATE", Map.of("paga", false, "estornoQuitacao", true));
        return resposta(entity);
    }
}
