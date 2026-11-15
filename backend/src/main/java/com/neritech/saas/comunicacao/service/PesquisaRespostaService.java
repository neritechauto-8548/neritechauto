package com.neritech.saas.comunicacao.service;

import com.neritech.saas.cliente.repository.ClienteRepository;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.comunicacao.domain.*;
import com.neritech.saas.comunicacao.domain.enums.TipoItemQuestionario;
import com.neritech.saas.comunicacao.domain.enums.StatusPesquisa;
import com.neritech.saas.comunicacao.dto.PesquisaRespostaRequest;
import com.neritech.saas.comunicacao.dto.PesquisaRespostaResponse;
import com.neritech.saas.comunicacao.dto.PesquisaResumoResponse;
import com.neritech.saas.comunicacao.repository.*;
import jakarta.persistence.EntityNotFoundException;
import java.util.*;
import java.time.LocalDate;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PesquisaRespostaService {
    private final QuestionarioRepository questionarios;
    private final ItQuestionarioRepository perguntas;
    private final ClienteRepository clientes;
    private final PesquisaRespostaRepository repository;
    private final ItQuestionarioOpcaoRepository opcoes;

    public PesquisaRespostaService(QuestionarioRepository questionarios,
            ItQuestionarioRepository perguntas, ClienteRepository clientes,
            PesquisaRespostaRepository repository, ItQuestionarioOpcaoRepository opcoes) {
        this.questionarios = questionarios;
        this.perguntas = perguntas;
        this.clientes = clientes;
        this.repository = repository;
        this.opcoes = opcoes;
    }

    private Questionario requireQuestionario(Long questionarioId) {
        Long empresaId = TenantAccess.requireCurrent();
        Questionario q = questionarios.findById(questionarioId)
            .orElseThrow(() -> new EntityNotFoundException("Questionário não encontrado"));
        TenantAccess.require(q.getEmpresaId());
        return q;
    }

    @Transactional(readOnly = true)
    public PesquisaResumoResponse resumo(Long questionarioId) {
        return resumo(questionarioId, null, null);
    }

    @Transactional(readOnly = true)
    public PesquisaResumoResponse resumo(Long questionarioId, LocalDate dataInicio, LocalDate dataFim) {
        requireQuestionario(questionarioId);
        return new PesquisaResumoResponse(questionarioId, repository.count(filtros(questionarioId, dataInicio, dataFim)));
    }

    @Transactional(readOnly = true)
    public Page<PesquisaRespostaResponse> listar(Long questionarioId, Pageable pageable) {
        return listar(questionarioId, pageable, null, null);
    }

    @Transactional(readOnly = true)
    public Page<PesquisaRespostaResponse> listar(Long questionarioId, Pageable pageable,
            LocalDate dataInicio, LocalDate dataFim) {
        requireQuestionario(questionarioId);
        return repository.findAll(filtros(questionarioId, dataInicio, dataFim), pageable)
                .map(PesquisaRespostaResponse::from);
    }

    private Specification<PesquisaResposta> filtros(Long questionarioId, LocalDate dataInicio, LocalDate dataFim) {
        if (dataInicio != null && dataFim != null && dataInicio.isAfter(dataFim))
            throw new BusinessException("A data inicial deve ser anterior ou igual à data final.");
        Long empresaId = TenantAccess.requireCurrent();
        return (root, query, cb) -> {
            List<Predicate> conditions = new ArrayList<>();
            conditions.add(cb.equal(root.get("empresaId"), empresaId));
            conditions.add(cb.equal(root.get("questionario").get("id"), questionarioId));
            if (dataInicio != null) conditions.add(cb.greaterThanOrEqualTo(root.get("dataCadastro"), dataInicio.atStartOfDay()));
            if (dataFim != null) conditions.add(cb.lessThan(root.get("dataCadastro"), dataFim.plusDays(1).atStartOfDay()));
            if (query != null) query.distinct(true);
            return cb.and(conditions.toArray(new Predicate[0]));
        };
    }

    public PesquisaRespostaResponse registrar(Long questionarioId, PesquisaRespostaRequest input) {
        Questionario questionario = requireQuestionario(questionarioId);
        Long empresaId = TenantAccess.requireCurrent();
        UUID chave;
        try { chave = UUID.fromString(input.chaveIdempotencia()); }
        catch (IllegalArgumentException ex) { throw new BusinessException("Chave de idempotência inválida."); }

        String normalizedKey = chave.toString();
        Optional<PesquisaResposta> existing = repository.findByEmpresaIdAndChaveIdempotencia(empresaId, normalizedKey);
        if (existing.isPresent()) {
            PesquisaResposta r = existing.get();
            if (!r.getQuestionario().getId().equals(questionarioId)
                || !r.getCliente().getId().equals(input.clienteId())) {
                throw new BusinessException("A chave informada pertence a outra resposta.");
            }
            return PesquisaRespostaResponse.from(r);
        }
        if (questionario.getStatusPesquisa() != StatusPesquisa.PUBLISHED
                || !Boolean.TRUE.equals(questionario.getSnAtivo())) {
            throw new BusinessException("Somente pesquisas publicadas e ativas recebem respostas.");
        }
        var cliente = clientes.findByIdScoped(input.clienteId())
            .orElseThrow(() -> new EntityNotFoundException("Cliente não encontrado nesta empresa"));
        List<ItQuestionario> items = perguntas.findByQuestionarioId(questionarioId);
        if (items.isEmpty()) throw new BusinessException("Questionário sem perguntas cadastradas.");
        if (input.respostas().size() != items.size()) {
            throw new BusinessException("Todas as perguntas cadastradas precisam ser respondidas.");
        }
        Map<Long, PesquisaRespostaRequest.Item> values = new HashMap<>();
        for (PesquisaRespostaRequest.Item answer : input.respostas()) {
            if (values.putIfAbsent(answer.perguntaId(), answer) != null) {
                throw new BusinessException("Pergunta respondida mais de uma vez.");
            }
        }

        PesquisaResposta response = new PesquisaResposta();
        response.setEmpresaId(empresaId);
        response.setQuestionario(questionario);
        response.setCliente(cliente);
        response.setChaveIdempotencia(normalizedKey);
        for (ItQuestionario item : items) {
            PesquisaRespostaRequest.Item inputItem = values.get(item.getId());
            if (inputItem == null) throw new BusinessException("Uma pergunta obrigatória não foi respondida.");
            List<String> opcoesValidas = opcoes.findByPerguntaIdOrderBySequenciaAsc(item.getId()).stream()
                    .map(ItQuestionarioOpcao::getDescricao).toList();
            if (item.getTpItQuestionario() == TipoItemQuestionario.SN && opcoesValidas.isEmpty())
                opcoesValidas = List.of("Sim", "Não");
            String normalized = normalize(inputItem, item.getTpItQuestionario(), opcoesValidas);
            PesquisaRespostaItem answer = new PesquisaRespostaItem();
            answer.setPergunta(item);
            answer.setPerguntaTexto(item.getDsItQuestionario());
            answer.setPerguntaTipo(item.getTpItQuestionario());
            answer.setRespostaTexto(normalized);
            response.addItem(answer);
        }
        return PesquisaRespostaResponse.from(repository.saveAndFlush(response));
    }

    private String normalize(PesquisaRespostaRequest.Item input, TipoItemQuestionario type, List<String> opcoesValidas) {
        String value = input.valor() == null ? "" : input.valor().trim();
        if (type == TipoItemQuestionario.UE) {
            if (value.isBlank() || !opcoesValidas.contains(value))
                throw new BusinessException("Selecione uma das opções disponíveis.");
            return value;
        }
        if (type == TipoItemQuestionario.ME) {
            List<String> selected = input.valores() == null ? List.of()
                    : input.valores().stream().map(String::trim).filter(v -> !v.isBlank()).distinct().toList();
            if (selected.isEmpty() || selected.size() > 20 || !opcoesValidas.containsAll(selected))
                throw new BusinessException("Selecione uma ou mais opções disponíveis.");
            String encoded = String.join(String.valueOf((char) 31), selected);
            if (encoded.length() > 1000) throw new BusinessException("A resposta excede mil caracteres.");
            return encoded;
        }
        if (value.isBlank() || value.length() > 1000) {
            throw new BusinessException("Resposta vazia ou acima de mil caracteres.");
        }
        return switch (type) {
            case SN -> {
                String answer = value.toUpperCase(Locale.ROOT);
                if (!answer.equals("SIM") && !answer.equals("NAO")) {
                    throw new BusinessException("Resposta sim/não inválida; use SIM ou NAO.");
                }
                yield answer;
            }
            case AV, CL -> {
                try {
                    int valueNum = Integer.parseInt(value);
                    if (valueNum < 1 || valueNum > 10) throw new NumberFormatException();
                    yield Integer.toString(valueNum);
                } catch (NumberFormatException ex) {
                    throw new BusinessException("A avaliação deve estar entre 1 e 10.");
                }
            }
            case AB, CO -> value;
            case UE, ME -> throw new BusinessException("Tipo de pergunta incompatível.");
        };
    }
}
