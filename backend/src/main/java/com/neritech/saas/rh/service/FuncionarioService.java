package com.neritech.saas.rh.service;

import com.neritech.saas.rh.domain.Funcionario;
import com.neritech.saas.rh.domain.Cargo;
import com.neritech.saas.empresa.domain.DepartamentoContabio;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.rh.dto.FuncionarioRequest;
import com.neritech.saas.rh.dto.FuncionarioResponse;
import com.neritech.saas.rh.mapper.FuncionarioMapper;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import com.neritech.saas.rh.domain.enums.StatusFuncionario;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.Objects;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.neritech.saas.util.DocumentoValidator;
import java.time.LocalDate;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FuncionarioService {

    private final FuncionarioRepository repository;
    private final FuncionarioMapper mapper;
    private final com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository usuarioRepository;
    private final com.neritech.saas.gestaoUsuarios.service.UsuarioService usuarioService;
    private final com.neritech.saas.gestaoUsuarios.repository.SessaoUsuarioRepository sessoes;
    private final UsuarioPerfilHelper usuarioPerfilHelper;
    private final jakarta.persistence.EntityManager entityManager;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper;

    public Page<FuncionarioResponse> findAll(Long empresaId, String query,
            com.neritech.saas.rh.domain.enums.StatusFuncionario status, Long cargoId,
            Long departamentoId, Pageable pageable) {
        if (!java.util.List.of(20, 50, 100).contains(pageable.getPageSize())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
        }
        String normalized = query == null || query.isBlank() ? "" : query.trim();
        return repository.search(TenantAccess.require(empresaId), normalized, status, cargoId, departamentoId, pageable)
                .map(mapper::toResponse);
    }

    /**
     * Filtros independentes da listagem de funcionários. Preserva a busca geral legada
     * e escopa todo o resultado ao tenant autenticado.
     */
    public Page<FuncionarioResponse> findAllAdvanced(Long empresaId, String query,
            com.neritech.saas.rh.domain.enums.StatusFuncionario status, Long cargoId,
            Long departamentoId, String nome, String funcao, String registro, Pageable pageable) {
        if (!java.util.List.of(20, 50, 100).contains(pageable.getPageSize())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
        }
        String nomeFiltro = normalizeFilter(nome);
        String funcaoFiltro = normalizeFilter(funcao);
        String registroFiltro = normalizeFilter(registro);
        String buscaGeral = normalizeFilter(query);
        var ordenacao = pageable.getSort();
        if (ordenacao.stream().anyMatch(ordem -> !Set.of("id", "nomeCompleto", "sexo", "matricula", "status").contains(ordem.getProperty()))) {
            throw new IllegalArgumentException("Campo de ordenação inválido.");
        }
        if (ordenacao.getOrderFor("id") == null) ordenacao = ordenacao.and(org.springframework.data.domain.Sort.by("id"));
        var pagina = org.springframework.data.domain.PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), ordenacao);
        return repository.searchAdvanced(TenantAccess.require(empresaId), buscaGeral, status,
                cargoId, departamentoId, nomeFiltro, funcaoFiltro, registroFiltro, pagina)
                .map(mapper::toResponse);
    }

    private String normalizeFilter(String value) {
        if (value == null || value.isBlank()) return "";
        String normalized = value.trim();
        if (normalized.length() > 120) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Filtro ultrapassa 120 caracteres");
        }
        // Escape characters used by SQL LIKE, preserving literal search semantics.
        return normalized.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    public FuncionarioResponse findById(Long id) {
        return mapper.toResponse(findOwned(id));
    }

    @Transactional
    public FuncionarioResponse create(FuncionarioRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        validateRelations(request, empresaId, null);
        validarFuncionario(request, null);

        Funcionario entity = mapper.toEntity(request);
        entity.setCpf(cpfNormalizado(request.cpf()));
        if (entity.getMatricula() == null || entity.getMatricula().isBlank()) {
            Long seq = jdbc.queryForObject("select nextval('seq_funcionarios_registro_interno')", Long.class);
            entity.setMatricula("AUTO-" + seq);
        }
        if (entity.getStatus() == null) entity.setStatus(com.neritech.saas.rh.domain.enums.StatusFuncionario.ATIVO);
        entity = repository.saveAndFlush(entity);
        audit(entity, "INSERT", auditFields(entity));
        return mapper.toResponse(entity);
    }

    @Transactional
    public FuncionarioResponse update(Long id, FuncionarioRequest request) {
        Long empresaId = TenantAccess.require(request.empresaId());
        Funcionario entity = findOwned(id);
        exigirVersao(entity, request.versao());
        if (entity.getUsuarioId() != null && request.usuarioId() != null
                && !Objects.equals(entity.getUsuarioId(), request.usuarioId())) {
            throw conflito("Altere o vínculo pela gestão de usuários.");
        }
        java.util.Map<String, Object> before = auditFields(entity);
        validateRelations(request, empresaId, entity);
        validarFuncionario(request, entity);
        StatusFuncionario anterior = entity.getStatus();
        StatusFuncionario novaSituacao = request.status() == null ? anterior : request.status();
        validarMudancaDeAcesso(entity, novaSituacao);

        mapper.updateEntity(request, entity);
        entity.setCpf(cpfNormalizado(request.cpf()));
        entity = repository.saveAndFlush(entity);
        entityManager.refresh(entity);
        if (anterior != entity.getStatus()) revogarSessoesSeInativo(entity);
        audit(entity, "UPDATE", changed(before, auditFields(entity)));
        return mapper.toResponse(entity);
    }


    // Funcionario nao herda TenantEntity: escopo aplicado na consulta SQL.
    private Funcionario findOwned(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Funcionário não encontrado"));
    }

    private void validateLinkedUser(Funcionario entity) {
        if (entity.getUsuarioId() != null && usuarioRepository.findById(entity.getUsuarioId())
                .filter(user -> entity.getEmpresaId().equals(user.getEmpresaId())).isEmpty()) {
            throw new ResourceNotFoundException("Usuário não encontrado");
        }
    }

    private void validateRelations(FuncionarioRequest request, Long empresaId, Funcionario atual) {
        Long currentId = atual == null ? null : atual.getId();
        if (request.usuarioId() != null && usuarioRepository.findById(request.usuarioId())
                .filter(usuario -> empresaId.equals(usuario.getEmpresaId())).isEmpty()) {
            throw new ResourceNotFoundException("Usuário não encontrado");
        }
        if (request.usuarioId() != null && (atual == null || !Objects.equals(atual.getUsuarioId(), request.usuarioId()))) {
            var autenticacao = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            if (autenticacao == null || autenticacao.getAuthorities().stream().noneMatch(permissao ->
                    Set.of("ROLE_ADMIN", "perm_usuario_editar_usuarios").contains(permissao.getAuthority()))) {
                throw new org.springframework.security.access.AccessDeniedException("Sem permissão para vincular usuário.");
            }
            usuarioService.validarAlteracaoDeAcessoPorFuncionario(request.usuarioId(), acessoBloqueado(request.status()));
        }
        if (request.usuarioId() != null && (currentId == null
                ? repository.findByEmpresaIdAndUsuarioId(empresaId, request.usuarioId()).isPresent()
                : repository.existsByEmpresaIdAndUsuarioIdAndIdNot(empresaId, request.usuarioId(), currentId))) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "Usuário já vinculado a outro funcionário");
        }
        boolean comissaoPositiva = (request.comissaoPecas() != null && request.comissaoPecas().signum() > 0)
                || (request.comissaoServicos() != null && request.comissaoServicos().signum() > 0);
        if (comissaoPositiva && request.cargoId() == null) {
            throw new IllegalArgumentException("Selecione um cargo que permita comissionamento.");
        }
        if (request.cargoId() != null) {
            Cargo cargo = entityManager.find(Cargo.class, request.cargoId());
            if (cargo == null || !empresaId.equals(cargo.getEmpresaId()) || (!Boolean.TRUE.equals(cargo.getAtivo()) && (atual == null || !Objects.equals(atual.getCargoId(), request.cargoId())))) {
                throw new ResourceNotFoundException("Cargo não encontrado");
            }
            if (comissaoPositiva && !Boolean.TRUE.equals(cargo.getTemComissao())) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                        "O cargo selecionado não permite comissionamento");
            }
        }
        if (request.departamentoId() != null) {
            DepartamentoContabio departamento = entityManager.find(DepartamentoContabio.class, request.departamentoId());
            if (departamento == null || !empresaId.equals(departamento.getEmpresa().getId())
                    || (!Boolean.TRUE.equals(departamento.getAtivo()) && (atual == null || !Objects.equals(atual.getDepartamentoId(), request.departamentoId())))) {
                throw new ResourceNotFoundException("Departamento não encontrado");
            }
        }
    }

    private void validarFuncionario(FuncionarioRequest request, Funcionario atual) {
        if (!DocumentoValidator.isValidCpf(request.cpf())) {
            throw new IllegalArgumentException("CPF inválido");
        }
        String cpf = cpfNormalizado(request.cpf());
        Long id = atual == null ? 0L : atual.getId();
        if (repository.existeOutroCpf(request.empresaId(), cpf, id)) {
            throw conflito("CPF já cadastrado para esta empresa.");
        }
        if (request.matricula() != null && repository.existsByEmpresaIdAndMatriculaAndIdNot(
                request.empresaId(), request.matricula(), id)) {
            throw conflito("Matrícula já cadastrada para esta empresa.");
        }

        LocalDate nascimento = request.dataNascimento();
        LocalDate admissao = request.dataAdmissao();
        LocalDate desligamento = request.dataDemissao();
        StatusFuncionario status = request.status() != null ? request.status()
                : atual == null ? StatusFuncionario.ATIVO : atual.getStatus();
        if (nascimento != null && nascimento.isAfter(LocalDate.now().minusYears(16))) {
            throw new IllegalArgumentException("O colaborador deve ter pelo menos 16 anos.");
        }
        if (nascimento != null && admissao != null && !admissao.isAfter(nascimento)) {
            throw new IllegalArgumentException("A admissão deve ser posterior ao nascimento.");
        }
        if (desligamento != null && ((admissao != null && desligamento.isBefore(admissao))
                || (nascimento != null && !desligamento.isAfter(nascimento)))) {
            throw new IllegalArgumentException("A data de desligamento é incompatível com o nascimento ou a admissão.");
        }
        validarSituacao(status, desligamento);
    }

    private void validarSituacao(StatusFuncionario status, LocalDate desligamento) {
        if (status == StatusFuncionario.ATIVO && desligamento != null) {
            throw conflito("Remova a data de desligamento antes de ativar o funcionário.");
        }
    }

    private static String cpfNormalizado(String cpf) {
        return cpf.replaceAll("[.\\-\\s]", "");
    }

    private static ResponseStatusException conflito(String mensagem) {
        return new ResponseStatusException(HttpStatus.CONFLICT, mensagem);
    }

    private static void exigirVersao(Funcionario entity, Integer versao) {
        if (versao == null || !Objects.equals(versao, entity.getVersao())) {
            throw conflito("Funcionário foi alterado; recarregue antes de salvar.");
        }
    }

    @Transactional
    public FuncionarioResponse alterarSituacao(Long id, StatusFuncionario status, Integer versao) {
        if (status != StatusFuncionario.ATIVO && status != StatusFuncionario.INATIVO) {
            throw new IllegalArgumentException("Selecione Ativo ou Inativo.");
        }
        Funcionario entity = findOwned(id);
        exigirVersao(entity, versao);
        if (entity.getStatus() == status) return mapper.toResponse(entity);
        if (entity.getStatus() == StatusFuncionario.DEMITIDO || entity.getStatus() == StatusFuncionario.APOSENTADO) {
            throw conflito("A alteração de situação exige revisar o desligamento do funcionário.");
        }
        validarSituacao(status, entity.getDataDemissao());
        validarMudancaDeAcesso(entity, status);
        entity.setStatus(status);
        repository.flush();
        revogarSessoesSeInativo(entity);
        audit(entity, "UPDATE", java.util.Map.of("status", status));
        return mapper.toResponse(entity);
    }

    private void validarMudancaDeAcesso(Funcionario funcionario, StatusFuncionario destino) {
        if (funcionario.getUsuarioId() == null
                || acessoBloqueado(funcionario.getStatus()) == acessoBloqueado(destino)) return;
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getAuthorities().stream().noneMatch(permissao ->
                Set.of("ROLE_ADMIN", "perm_usuario_editar_usuarios").contains(permissao.getAuthority()))) {
            throw new org.springframework.security.access.AccessDeniedException("Sem permissão para alterar o acesso vinculado.");
        }
        usuarioService.validarAlteracaoDeAcessoPorFuncionario(funcionario.getUsuarioId(), acessoBloqueado(destino));
    }

    private void revogarSessoesSeInativo(Funcionario funcionario) {
        if (funcionario.getUsuarioId() == null || !acessoBloqueado(funcionario.getStatus())) return;
        sessoes.findByUsuarioIdAndAtivoTrue(funcionario.getUsuarioId()).stream()
                .filter(sessao -> funcionario.getEmpresaId().equals(sessao.getEmpresaId()))
                .forEach(sessao -> sessao.setAtivo(false));
    }

    private boolean acessoBloqueado(StatusFuncionario status) {
        return status != null && status.bloqueiaAcessoSistema();
    }

    @Transactional
    public void delete(Long id) {
        Funcionario entity = findOwned(id);
        if (entity.getUsuarioId() != null) {
            throw conflito("Funcionário vinculado a uma conta de acesso. Inative o cadastro para preservar o vínculo.");
        }
        var dadosExclusao = auditFields(entity);
        dadosExclusao.put("excluidoPermanentemente", true);
        repository.delete(entity);
        try {
            repository.flush();
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            throw conflito("Funcionário com vínculos que precisam ser preservados. Inative o cadastro.");
        }
        audit(entity, "DELETE", dadosExclusao);
    }

    private java.util.Map<String, Object> auditFields(Funcionario f) {
        java.util.Map<String, Object> values = new java.util.LinkedHashMap<>();
        values.put("matricula", f.getMatricula()); values.put("nomeCompleto", f.getNomeCompleto());
        values.put("cargoId", f.getCargoId()); values.put("departamentoId", f.getDepartamentoId());
        values.put("usuarioId", f.getUsuarioId()); values.put("status", f.getStatus());
        values.put("dataAdmissao", f.getDataAdmissao());
        values.put("dataDemissao", f.getDataDemissao());
        values.put("comissaoPecas", f.getComissaoPecas());
        values.put("comissaoServicos", f.getComissaoServicos());
        values.put("registroProfissional", f.getRegistroProfissional());
        values.put("tipoProfissional", f.getTipoProfissional());
        values.put("areaAtuacao", f.getAreaAtuacao());
        values.put("perfilProfissional", f.getPerfilProfissional());
        return values;
    }

    private java.util.Map<String, Object> changed(java.util.Map<String, Object> before, java.util.Map<String, Object> after) {
        java.util.Map<String, Object> values = new java.util.LinkedHashMap<>();
        after.forEach((key, value) -> { if (!java.util.Objects.equals(before.get(key), value)) values.put(key, value); });
        return values;
    }

    private void audit(Funcionario employee, String operation, java.util.Map<String, ?> values) {
        if (values.isEmpty()) return;
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        var actor = auth == null ? java.util.Optional.<com.neritech.saas.gestaoUsuarios.domain.Usuario>empty()
                : usuarioRepository.findByEmailIgnoreCaseAndEmpresaId(auth.getName(), employee.getEmpresaId());
        if (actor.isEmpty()) throw new org.springframework.security.access.AccessDeniedException("Autor inválido");
        try {
            jdbc.update("""
                    insert into logs_alteracoes (empresa_id,tabela_afetada,registro_id,operacao,
                    campos_alterados,valores_novos,usuario_responsavel,contexto_operacao,data_alteracao)
                    values (?,'funcionarios',?,?,?,?,?,'ADM-004',current_timestamp)
                    """, employee.getEmpresaId(), employee.getId(), operation,
                    objectMapper.writeValueAsString(values.keySet()), objectMapper.writeValueAsString(values), actor.get().getId());
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            throw new IllegalStateException("Falha ao auditar funcionário", ex);
        }
    }

    public org.springframework.data.domain.Page<com.neritech.saas.rh.dto.FuncionarioAlteracaoResponse> history(
            Long id, int page, int size) {
        Funcionario owned = findOwned(id);
        if (page < 0 || !java.util.List.of(20, 50, 100).contains(size)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
        }
        var pageable = org.springframework.data.domain.PageRequest.of(page, size);
        Long total = jdbc.queryForObject("select count(*) from logs_alteracoes where empresa_id=? and tabela_afetada='funcionarios' and registro_id=? and contexto_operacao='ADM-004'",
                Long.class, owned.getEmpresaId(), id);
        var content = jdbc.query("""
                select operacao,campos_alterados,valores_novos,usuario_responsavel,data_alteracao
                from logs_alteracoes where empresa_id=? and tabela_afetada='funcionarios'
                and registro_id=? and contexto_operacao='ADM-004'
                order by data_alteracao desc,id desc limit ? offset ?
                """, (rs, row) -> new com.neritech.saas.rh.dto.FuncionarioAlteracaoResponse(
                rs.getString(1), rs.getString(2), rs.getString(3), rs.getLong(4), rs.getTimestamp(5).toLocalDateTime()),
                owned.getEmpresaId(), id, size, pageable.getOffset());
        return new org.springframework.data.domain.PageImpl<>(content, pageable, total == null ? 0 : total);
    }

    public FuncionarioResponse findByUsuarioId(Long empresaId, Long usuarioId) {
        return repository.findByEmpresaIdAndUsuarioId(TenantAccess.require(empresaId), usuarioId)
                .map(mapper::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Funcionário não vinculado a este usuário"));
    }

    public void validateFotoUpload(Long id) {
        Funcionario entity = findOwned(id);
        validateLinkedUser(entity);
    }

    public String buscarFoto(Long id) {
        String caminho = findOwned(id).getFotoFuncionarioUrl();
        if (caminho == null || caminho.isBlank()) {
            throw new ResourceNotFoundException("Foto não encontrada.");
        }
        return caminho;
    }

    public record TrocaFoto(FuncionarioResponse funcionario, String anterior) {}

    @Transactional
    public TrocaFoto updateFotoPath(Long id, String fotoPath) {
        Funcionario entity = findOwned(id);
        validateLinkedUser(entity);
        String anterior = entity.getFotoFuncionarioUrl();
        entity.setFotoFuncionarioUrl(fotoPath);
        entity = repository.saveAndFlush(entity);
        audit(entity, "UPDATE", java.util.Map.of("foto", fotoPath == null ? "removida" : "atualizada"));

        // Update the user profile avatar if a user is linked
        if (entity.getUsuarioId() != null) {
            String baseUrl = (fotoPath == null || fotoPath.isBlank()) ? null : "/api/v1/rh/funcionarios/" + id + "/foto?t=" + System.currentTimeMillis();
            usuarioPerfilHelper.updateAvatar(entity.getUsuarioId(), entity.getEmpresaId(), baseUrl);
        }

        return new TrocaFoto(mapper.toResponse(entity), anterior);
    }
}
