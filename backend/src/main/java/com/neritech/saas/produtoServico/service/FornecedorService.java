package com.neritech.saas.produtoServico.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.produtoServico.domain.Fornecedor;
import com.neritech.saas.produtoServico.domain.enums.ClassificacaoFornecedor;
import com.neritech.saas.produtoServico.domain.enums.TipoPessoa;
import com.neritech.saas.produtoServico.dto.FornecedorRequest;
import com.neritech.saas.produtoServico.dto.FornecedorResponse;
import com.neritech.saas.produtoServico.mapper.FornecedorMapper;
import com.neritech.saas.produtoServico.repository.FornecedorRepository;
import com.neritech.saas.util.DocumentoValidator;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

@Service
public class FornecedorService {
    private final FornecedorRepository repository;
    private final FornecedorMapper mapper;
    private final FornecedorHistoricoService auditoria;
    private final JdbcTemplate jdbc;

    public FornecedorService(FornecedorRepository repository, FornecedorMapper mapper,
                             FornecedorHistoricoService auditoria, JdbcTemplate jdbc) {
        this.repository = repository;
        this.mapper = mapper;
        this.auditoria = auditoria;
        this.jdbc = jdbc;
    }

    @Transactional
    public FornecedorResponse create(FornecedorRequest request) {
        Long tenant = TenantAccess.require(request.empresaId());
        validar(request, tenant, null);
        Fornecedor entity = mapper.toEntity(request);
        entity.setEmpresaId(tenant);
        normalizarIdentificacao(entity, request);
        if (entity.getClassificacao() == null) entity.setClassificacao(ClassificacaoFornecedor.OUTROS);
        if (entity.getAtivo() == null) entity.setAtivo(true);
        Fornecedor saved;
        try {
            saved = repository.saveAndFlush(entity);
        } catch (DataIntegrityViolationException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Documento duplicado ou vínculo em conflito", duplicate);
        }
        auditoria.registrar(saved, Map.of());
        return mapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public FornecedorResponse findById(Long id) {
        return mapper.toResponse(findEntity(id));
    }

    @Transactional(readOnly = true)
    public Page<FornecedorResponse> findAll(Long empresaId, Pageable pageable) {
        TenantAccess.require(empresaId);
        return repository.findByEmpresaId(empresaId, pageable).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<FornecedorResponse> search(Long empresaId, String query, Pageable pageable) {
        TenantAccess.require(empresaId);
        return repository.search(empresaId, filtroTexto(query), pageable).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<FornecedorResponse> filter(Long empresaId, String termo, Boolean ativo, String cidade, Pageable pageable) {
        TenantAccess.require(empresaId);
        return repository.filter(empresaId, filtroTexto(termo), ativo, filtroTexto(cidade), pageable)
                .map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<FornecedorResponse> filterDetalhado(Long empresaId, String termo, Boolean ativo,
            String cidade, String documento, String nome, Pageable page) {
        TenantAccess.require(empresaId);
        String busca = filtroTexto(termo);
        String buscaDocumento = busca.matches("[A-Za-z0-9./ -]+") ? documento(busca) : "";
        return repository.filterDetalhado(empresaId, busca, buscaDocumento, ativo, filtroTexto(cidade),
                documento==null?"":documento.replaceAll("[^A-Za-z0-9]","").toUpperCase(Locale.ROOT),
                filtroTexto(nome), page).map(mapper::toResponse);
    }

    private static String filtroTexto(String value) {
        return value == null || value.isBlank() ? "" : value.trim();
    }

    @Transactional
    public FornecedorResponse update(Long id, FornecedorRequest request) {
        return update(id, request, null);
    }

    @Transactional
    public FornecedorResponse update(Long id, FornecedorRequest request, Integer expectedVersion) {
        Long tenant = TenantAccess.require(request.empresaId());
        Fornecedor entity = findEntity(id);
        if (expectedVersion != null && !Objects.equals(expectedVersion, entity.getVersao())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Fornecedor alterado por outra sessão; recarregue antes de salvar");
        }
        validar(request, tenant, id);
        Map<String, Object> anterior = FornecedorHistoricoService.campos(entity);
        mapper.updateEntityFromRequest(request, entity);
        normalizarIdentificacao(entity, request);
        Fornecedor saved;
        try {
            saved = repository.saveAndFlush(entity);
        } catch (DataIntegrityViolationException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Documento duplicado ou vínculo em conflito", duplicate);
        }
        auditoria.registrar(saved, anterior);
        return mapper.toResponse(saved);
    }

    /** Exclui fisicamente somente quando não há lançamentos financeiros legados sem chave estrangeira. */
    @Transactional
    public void delete(Long id) {
        Fornecedor entity = findEntity(id);
        Long tenant = TenantAccess.require(entity.getEmpresaId());
        Long referenciasFinanceiras = jdbc.queryForObject("""
            SELECT
              (SELECT COUNT(*) FROM fin_contas_pagar WHERE empresa_id = ? AND fornecedor_id = ?) +
              (SELECT COUNT(*) FROM fin_fluxo_caixa WHERE empresa_id = ? AND fornecedor_id = ?)
            """, Long.class, tenant, id, tenant, id);
        if (referenciasFinanceiras != null && referenciasFinanceiras > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Não é possível excluir: existem lançamentos financeiros vinculados a este fornecedor");
        }

        auditoria.registrarExclusao(entity);
        try {
            // Contatos pertencem ao cadastro; os meios são removidos pela FK com ON DELETE CASCADE.
            jdbc.update("DELETE FROM contatos_fornecedor WHERE empresa_id = ? AND fornecedor_id = ?", tenant, id);
            repository.delete(entity);
            repository.flush();
        } catch (DataIntegrityViolationException vinculoExistente) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Não é possível excluir: existem compras, cotações, devoluções, itens ou outros registros vinculados", vinculoExistente);
        }
    }

    @Transactional(readOnly = true)
    public Page<FornecedorHistoricoService.Alteracao> historico(Long id, int page, int size) {
        Fornecedor entity = findEntity(id);
        return auditoria.historico(entity.getEmpresaId(), entity.getId(), page, size);
    }

    /** Compartilhado com pedidos e cotações; nunca basta validar somente o ID. */
    @Transactional(readOnly = true)
    public Fornecedor requireActive(Long id, Long empresaId) {
        TenantAccess.require(empresaId);
        Fornecedor entity = findEntity(id);
        if (!Boolean.TRUE.equals(entity.getAtivo())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Fornecedor inativo; escolha um fornecedor ativo");
        }
        return entity;
    }

    private Fornecedor findEntity(Long id) {
        Fornecedor entity = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Fornecedor não encontrado"));
        TenantAccess.require(entity.getEmpresaId());
        return entity;
    }

    private static String documento(String value) {
        if (value == null || value.isBlank()) return null;
        return value.replaceAll("[^a-zA-Z0-9]", "").toUpperCase(Locale.ROOT);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static void normalizarIdentificacao(Fornecedor entity, FornecedorRequest request) {
        entity.setRazaoSocial(request.razaoSocial().strip());
        entity.setNomeFantasia(hasText(request.nomeFantasia()) ? request.nomeFantasia().strip() : entity.getRazaoSocial());
        entity.setCpf(documento(request.cpf()));
        entity.setCnpj(documento(request.cnpj()));
    }

    private void validar(FornecedorRequest r, Long tenant, Long editingId) {
        if (r.tipoPessoa() == null) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe o tipo de pessoa");
        }
        // Dados bancários pertencem ao Financeiro e jamais ao cadastro geral.
        if (hasText(r.bancoNome()) || hasText(r.bancoAgencia())
                || hasText(r.bancoConta()) || hasText(r.bancoPix())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Dados bancários devem ser configurados no módulo Financeiro");
        }
        String cpf = documento(r.cpf());
        String cnpj = documento(r.cnpj());
        if (r.tipoPessoa() == TipoPessoa.FISICA) {
            if ((cpf != null && !DocumentoValidator.isValidCpf(r.cpf())) || cnpj != null) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "CPF inválido ou CNPJ indevido para pessoa física");
            }
        } else if (r.tipoPessoa() == TipoPessoa.JURIDICA) {
            if ((cnpj != null && !DocumentoValidator.isValidCnpj(r.cnpj())) || cpf != null) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "CNPJ inválido ou CPF indevido para pessoa jurídica");
            }
        }
        if (r.cep() != null && !r.cep().isBlank() && !r.cep().matches("\\d{5}-?\\d{3}")) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "CEP inválido");
        }
        if (r.prazoPagamentoDias() != null && r.prazoPagamentoDias() < 0
                || r.limiteCredito() != null && r.limiteCredito().compareTo(BigDecimal.ZERO) < 0
                || r.descontoPadrao() != null && (r.descontoPadrao().compareTo(BigDecimal.ZERO) < 0
                    || r.descontoPadrao().compareTo(new BigDecimal("100")) > 0)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Condições de compra inválidas");
        }
        if (r.planoContasId() != null) {
            Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM fin_plano_contas WHERE id=? AND empresa_id=? AND ativo=true",
                    Integer.class, r.planoContasId(), tenant);
            if (count == null || count != 1) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Plano de contas não pertence à empresa autenticada ou está inativo");
        }
        if (cpf != null && repository.existsOtherCpf(tenant, cpf, editingId)
                || cnpj != null && repository.existsOtherCnpj(tenant, cnpj, editingId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "CPF/CNPJ já cadastrado nesta empresa");
        }
    }
}
