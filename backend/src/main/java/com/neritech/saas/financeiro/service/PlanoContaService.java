package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.PlanoConta;
import com.neritech.saas.financeiro.domain.enums.NaturezaSaldo;
import com.neritech.saas.financeiro.domain.enums.TipoContaContabil;
import com.neritech.saas.financeiro.dto.PlanoContaRequest;
import com.neritech.saas.financeiro.dto.PlanoContaResponse;
import com.neritech.saas.financeiro.mapper.PlanoContaMapper;
import com.neritech.saas.financeiro.repository.PlanoContaRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class PlanoContaService {

    private static final Pattern CODIGO_PAI = Pattern.compile("\\d{4}\\.");
    private static final Pattern CODIGO_FILHO = Pattern.compile("\\d{4}\\.\\d{4}");

    private final PlanoContaRepository repository;
    private final PlanoContaMapper mapper;

    @Transactional(readOnly = true)
    public Page<PlanoContaResponse> findAll(Long empresaId, Pageable pageable) {
        return repository.findByEmpresaId(empresaId, pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public PlanoContaResponse findById(Long id, Long empresaId) {
        return repository.findByIdAndEmpresaId(id, empresaId)
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Plano de contas nÃ£o encontrado"));
    }

    @Transactional
    public PlanoContaResponse create(Long empresaId, Long usuarioId, PlanoContaRequest request) {
        validarTipoDespesa(request);
        PlanoConta entity = mapper.toEntity(request);
        entity.setEmpresaId(empresaId);
        entity.setCriadoPor(usuarioId);

        if (request.contaPaiId() != null) {
            PlanoConta pai = repository.findByIdAndEmpresaId(request.contaPaiId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Conta pai nÃ£o encontrada"));
            entity.setContaPai(pai);
        }
        if (request.tipo() == null || request.tipo().isBlank()) entity.setTipo("GERAL");
        if (request.tipoConta() != TipoContaContabil.DESPESA) entity.setTipoDespesa(null);

        return mapper.toResponse(repository.save(entity));
    }

    public record LinhaImportacao(String codigo, String descricao, String receitaDespesa) {}
    public record ResultadoImportacao(int importados) {}

    @Transactional
    public ResultadoImportacao importar(Long empresaId, Long usuarioId, List<LinhaImportacao> linhas) {
        if (linhas == null || linhas.isEmpty() || linhas.size() > 5_000) {
            throw new IllegalArgumentException("Importe de 1 a 5.000 contas por arquivo.");
        }

        Map<String, LinhaImportacao> novas = new LinkedHashMap<>();
        Map<String, TipoContaContabil> tipos = new LinkedHashMap<>();
        for (LinhaImportacao linha : linhas) {
            if (linha == null) throw new IllegalArgumentException("A linha da conta não pode estar vazia.");
            String codigo = linha.codigo() == null ? "" : linha.codigo().strip();
            String descricao = linha.descricao() == null ? "" : linha.descricao().strip();
            String natureza = linha.receitaDespesa() == null ? "" : linha.receitaDespesa().strip().toUpperCase(Locale.ROOT);
            if (!CODIGO_PAI.matcher(codigo).matches() && !CODIGO_FILHO.matcher(codigo).matches()) {
                throw new IllegalArgumentException("Código inválido: use a máscara 0000. para conta pai ou 0000.0000 para conta filha.");
            }
            if (descricao.isBlank() || descricao.length() > 255) {
                throw new IllegalArgumentException("Descrição obrigatória com até 255 caracteres.");
            }
            if (!List.of("R", "D").contains(natureza)) {
                throw new IllegalArgumentException("Receita/Despesa deve ser R ou D.");
            }
            if (novas.putIfAbsent(codigo, new LinhaImportacao(codigo, descricao, natureza)) != null) {
                throw new IllegalArgumentException("Código duplicado no arquivo: " + codigo);
            }
            tipos.put(codigo, natureza.equals("R") ? TipoContaContabil.RECEITA : TipoContaContabil.DESPESA);
        }

        Map<String, PlanoConta> existentes = new LinkedHashMap<>();
        for (PlanoConta conta : repository.findAllByEmpresaId(empresaId)) {
            existentes.put(conta.getCodigo(), conta);
        }
        for (String codigo : novas.keySet()) {
            if (existentes.containsKey(codigo)) throw new IllegalArgumentException("A conta " + codigo + " já existe nesta empresa.");
            if (CODIGO_FILHO.matcher(codigo).matches()) {
                String paiCodigo = codigo.substring(0, 5);
                LinhaImportacao paiNovo = novas.get(paiCodigo);
                PlanoConta paiExistente = existentes.get(paiCodigo);
                if (paiNovo == null && paiExistente == null) {
                    throw new IllegalArgumentException("A conta pai " + paiCodigo + " precisa existir ou estar no arquivo.");
                }
                if (paiExistente != null && !Boolean.TRUE.equals(paiExistente.getAtivo())) {
                    throw new IllegalArgumentException("A conta pai " + paiCodigo + " está inativa.");
                }
                TipoContaContabil tipoPai = paiNovo != null ? tipos.get(paiCodigo) : paiExistente.getTipoConta();
                if (tipoPai != null && tipoPai != tipos.get(codigo)) {
                    throw new IllegalArgumentException("A conta filha deve ter a mesma Receita/Despesa da conta pai " + paiCodigo + ".");
                }
            }
        }

        List<LinhaImportacao> ordenadas = new ArrayList<>(novas.values());
        ordenadas.sort(Comparator.comparingInt(item -> item.codigo().length()));
        Map<String, Long> idsCriados = new LinkedHashMap<>();
        for (LinhaImportacao linha : ordenadas) {
            String codigo = linha.codigo();
            boolean filha = CODIGO_FILHO.matcher(codigo).matches();
            String paiCodigo = filha ? codigo.substring(0, 5) : null;
            Long paiId = paiCodigo == null ? null : idsCriados.get(paiCodigo);
            if (paiCodigo != null && paiId == null) paiId = existentes.get(paiCodigo).getId();
            boolean receita = tipos.get(codigo) == TipoContaContabil.RECEITA;
            PlanoContaRequest request = new PlanoContaRequest(
                    codigo, linha.descricao(), paiId, filha ? 2 : 1,
                    tipos.get(codigo), receita ? NaturezaSaldo.CREDORA : NaturezaSaldo.DEVEDORA,
                    "GERAL", receita ? null : "SEM_CLASSIFICACAO", filha, true);
            PlanoContaResponse criada = create(empresaId, usuarioId, request);
            idsCriados.put(codigo, criada.id());
        }
        return new ResultadoImportacao(idsCriados.size());
    }

    @Transactional
    public PlanoContaResponse update(Long id, Long empresaId, PlanoContaRequest request) {
        validarTipoDespesa(request);
        PlanoConta entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Plano de contas nÃ£o encontrado"));

        mapper.updateEntityFromDTO(request, entity);

        if (request.contaPaiId() != null) {
            if (request.contaPaiId().equals(id)) throw new IllegalArgumentException("Uma conta nÃ£o pode ser pai de si mesma");
            PlanoConta pai = repository.findByIdAndEmpresaId(request.contaPaiId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Conta pai nÃ£o encontrada"));
            entity.setContaPai(pai);
        } else {
            entity.setContaPai(null);
        }

        if (request.tipo() != null) entity.setTipo(request.tipo());
        entity.setTipoDespesa(request.tipoConta() == TipoContaContabil.DESPESA ? request.tipoDespesa() : null);
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public void delete(Long id, Long empresaId) {
        PlanoConta entity = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Plano de contas nÃ£o encontrado"));
        if (repository.existsByContaPai_IdAndEmpresaId(id, empresaId)) {
            throw new IllegalArgumentException("NÃ£o Ã© possÃ­vel excluir uma conta que possui contas filhas");
        }
        repository.delete(entity);
    }

    private void validarTipoDespesa(PlanoContaRequest request) {
        if (request.tipoConta() == TipoContaContabil.DESPESA
                && (request.tipoDespesa() == null || request.tipoDespesa().isBlank())) {
            throw new IllegalArgumentException("Tipo de despesa é obrigatório para contas de despesa");
        }
    }
}
