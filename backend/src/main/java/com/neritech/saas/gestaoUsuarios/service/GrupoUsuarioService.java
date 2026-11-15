package com.neritech.saas.gestaoUsuarios.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.gestaoUsuarios.domain.CatalogoPermissoesGrupo;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioAlteracaoResponse;
import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioRequest;
import com.neritech.saas.gestaoUsuarios.dto.GrupoUsuarioResponse;
import com.neritech.saas.gestaoUsuarios.dto.PermissaoResponse;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class GrupoUsuarioService {
    private static final List<PermissaoResponse> CATALOGO = CatalogoPermissoesGrupo.PERMISSOES;
    private static final Set<Long> IDS_PERMISSOES = CATALOGO.stream()
            .map(PermissaoResponse::id).collect(Collectors.toUnmodifiableSet());
    private static final String COLUNAS_PERMISSOES = CATALOGO.stream()
            .map(PermissaoResponse::valor).collect(Collectors.joining(", "));

    private final GrupoUsuarioRepository grupos;
    private final UsuarioRepository usuarios;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    @Transactional(readOnly = true)
    public Page<GrupoUsuarioResponse> buscar(String consulta, Boolean ativo, Pageable pagina) {
        Long empresaId = TenantAccess.requireCurrent();
        if (!List.of(20, 50, 100).contains(pagina.getPageSize())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
        }
        String termo = consulta == null ? "" : consulta.trim();
        return grupos.search(empresaId, termo, ativo, pagina).map(this::resposta);
    }

    @Transactional(readOnly = true)
    public GrupoUsuarioResponse buscarPorId(Long id) { return resposta(obterGrupo(id)); }

    @Transactional
    public GrupoUsuarioResponse criar(GrupoUsuarioRequest pedido) {
        Long empresaId = TenantAccess.requireCurrent();
        String descricao = normalizarNome(pedido.nome());
        validarNomeReservado(descricao);
        Set<String> selecionadas = validarPermissoes(pedido.permissaoIds());
        if (grupos.existsByEmpresaIdAndDescricaoIgnoreCase(empresaId, descricao)) conflito("Grupo já cadastrado");
        GrupoUsuario grupo = grupos.saveAndFlush(GrupoUsuario.builder().empresaId(empresaId)
                .descricao(descricao).sistema(false).ativo(pedido.ativo() == null || pedido.ativo()).build());
        gravarPermissoes(grupo, selecionadas);
        auditar(grupo, "INSERT", Map.of("descricao", descricao, "permissoes", selecionadas.stream().sorted().toList()));
        return resposta(grupo);
    }

    @Transactional
    public GrupoUsuarioResponse atualizar(Long id, GrupoUsuarioRequest pedido) {
        Long empresaId = TenantAccess.requireCurrent();
        GrupoUsuario grupo = obterGrupoParaAlteracao(id, empresaId);
        if (Boolean.TRUE.equals(grupo.getSistema())) conflito("Grupo predefinido não pode ser alterado");
        if (pedido.versao() == null || !pedido.versao().equals(grupo.getVersao())) conflito("Grupo foi alterado; recarregue antes de salvar");
        String descricao = normalizarNome(pedido.nome());
        validarNomeReservado(descricao);
        if (grupos.existsByEmpresaIdAndDescricaoIgnoreCaseAndIdNot(empresaId, descricao, id)) conflito("Grupo já cadastrado");
        Set<String> selecionadas = validarPermissoes(pedido.permissaoIds());
        Set<String> anteriores = lerPermissoes(grupo.getId(), empresaId, false);
        validarDelegacao(anteriores);
        Map<String, Object> antes = Map.of("descricao", grupo.getDescricao(), "ativo", grupo.getAtivo(), "permissoes", anteriores.stream().sorted().toList());
        grupo.setDescricao(descricao);
        if (pedido.ativo() != null) grupo.setAtivo(pedido.ativo());
        grupo.setDataAtualizacao(LocalDateTime.now());
        grupo = grupos.saveAndFlush(grupo);
        gravarPermissoes(grupo, selecionadas);
        Map<String, Object> depois = Map.of("descricao", grupo.getDescricao(), "ativo", grupo.getAtivo(), "permissoes", selecionadas.stream().sorted().toList());
        auditar(grupo, "UPDATE", diferencas(antes, depois));
        return resposta(grupo);
    }

    @Transactional
    public void excluir(Long id) {
        GrupoUsuario grupo = obterGrupoParaAlteracao(id, TenantAccess.requireCurrent());
        if (Boolean.TRUE.equals(grupo.getSistema())) conflito("Grupo predefinido não pode ser excluído");
        validarDelegacao(lerPermissoes(grupo.getId(), grupo.getEmpresaId(), false));
        if (grupos.countUsers(grupo.getEmpresaId(), id) > 0)
            conflito("Não é possível excluir um grupo vinculado a usuários. Transfira os usuários para outro grupo primeiro.");
        auditar(grupo, "DELETE", Map.of("descricao", grupo.getDescricao()));
        grupos.delete(grupo);
        grupos.flush();
    }

    @Transactional(readOnly = true)
    public Set<String> permissoesAtivas(Long grupoId, Long empresaId) {
        return lerPermissoes(grupoId, empresaId, true);
    }

    private Set<String> lerPermissoes(Long grupoId, Long empresaId, boolean somenteAtivo) {
        String filtro = somenteAtivo ? " and ativo" : "";
        return jdbc.query("select " + COLUNAS_PERMISSOES + " from grupos_usuarios where empresa_id=? and id=?" + filtro,
                rs -> {
                    if (!rs.next()) return Set.of();
                    Set<String> resultado = new LinkedHashSet<>();
                    for (PermissaoResponse permissao : CATALOGO) {
                        if ("S".equals(rs.getString(permissao.valor()))) resultado.add(permissao.valor());
                    }
                    return resultado;
                }, empresaId, grupoId);
    }

    @Transactional
    public void concederTodasAsPermissoes(Long grupoId, Long empresaId) {
        GrupoUsuario grupo = grupos.findByIdAndEmpresaId(grupoId, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Grupo não encontrado"));
        if (!grupo.administradorDoSistema()) throw new AccessDeniedException("Grupo administrativo inválido");
        gravarPermissoes(grupo, CATALOGO.stream().map(PermissaoResponse::valor).collect(Collectors.toSet()));
    }

    private void gravarPermissoes(GrupoUsuario grupo, Set<String> selecionadas) {
        String atualizacao = CATALOGO.stream()
                .map(p -> p.valor() + (selecionadas.contains(p.valor()) ? "='S'" : "='N'"))
                .collect(Collectors.joining(", "));
        jdbc.update("update grupos_usuarios set " + atualizacao + " where empresa_id=? and id=?", grupo.getEmpresaId(), grupo.getId());
    }

    private Set<String> validarPermissoes(Set<Long> selecionados) {
        if (selecionados == null || selecionados.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Necessário informar ao menos 1 permissão");
        }
        if (selecionados.stream().anyMatch(id -> id == null || !IDS_PERMISSOES.contains(id))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Permissão inválida");
        }
        Set<String> selecionadas = CATALOGO.stream().filter(p -> selecionados.contains(p.id()))
                .map(PermissaoResponse::valor).collect(Collectors.toSet());
        validarDelegacao(selecionadas);
        return selecionadas;
    }

    void validarDelegacao(Set<String> permissoesDoGrupo) {
        if (!podeDelegar(permissoesDoGrupo)) {
            throw new AccessDeniedException("O grupo contém permissões que você não possui");
        }
    }

    boolean podeDelegar(Set<String> permissoesDoGrupo) {
        var autenticacao = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacao == null || !autenticacao.isAuthenticated()) return false;
        Set<String> permissoesDoResponsavel = autenticacao.getAuthorities().stream()
                .map(org.springframework.security.core.GrantedAuthority::getAuthority).collect(Collectors.toSet());
        return permissoesDoResponsavel.contains("ROLE_ADMIN") || permissoesDoResponsavel.containsAll(permissoesDoGrupo);
    }

    private GrupoUsuarioResponse resposta(GrupoUsuario grupo) {
        Set<String> ativas = lerPermissoes(grupo.getId(), grupo.getEmpresaId(), false);
        Set<PermissaoResponse> respostas = CATALOGO.stream().filter(p -> ativas.contains(p.valor()))
                .collect(Collectors.toCollection(LinkedHashSet::new));
        return new GrupoUsuarioResponse(grupo.getId(), grupo.getEmpresaId(), grupo.getDescricao(), grupo.getDescricao(),
                grupo.getSistema(), grupo.getAtivo(), grupos.countUsers(grupo.getEmpresaId(), grupo.getId()),
                respostas, grupo.getDataAtualizacao(), grupo.getVersao());
    }

    private GrupoUsuario obterGrupo(Long id) {
        return grupos.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new ResourceNotFoundException("Grupo não encontrado"));
    }

    GrupoUsuario obterGrupoParaAlteracao(Long id, Long empresaId) {
        return grupos.bloquearPorIdEEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResourceNotFoundException("Grupo de usuário não encontrado"));
    }
    private static String normalizarNome(String nome) {
        if (nome == null || nome.isBlank()) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe a descrição do grupo");
        return nome.trim();
    }
    private static void validarNomeReservado(String nome) {
        if (GrupoUsuario.nomeAdministrativo(nome)) conflito("O grupo administrador é predefinido pelo sistema");
    }
    private static void conflito(String mensagem) { throw new ResponseStatusException(HttpStatus.CONFLICT, mensagem); }

    private Map<String, Object> diferencas(Map<String, Object> antes, Map<String, Object> depois) {
        Map<String, Object> resultado = new LinkedHashMap<>();
        depois.forEach((chave, valor) -> { if (!java.util.Objects.equals(antes.get(chave), valor)) resultado.put(chave, valor); });
        return resultado;
    }
    private void auditar(GrupoUsuario grupo, String operacao, Map<String, ?> valores) {
        if (valores.isEmpty()) return;
        var autenticacao = SecurityContextHolder.getContext().getAuthentication();
        var responsavel = autenticacao == null ? Optional.<com.neritech.saas.gestaoUsuarios.domain.Usuario>empty()
                : usuarios.findByEmailIgnoreCaseAndEmpresaId(autenticacao.getName(), grupo.getEmpresaId());
        if (responsavel.isEmpty()) throw new AccessDeniedException("Autor inválido");
        try {
            jdbc.update("insert into logs_alteracoes (empresa_id,tabela_afetada,registro_id,operacao,campos_alterados,valores_novos,usuario_responsavel,contexto_operacao,data_alteracao) values (?,'grupos_usuarios',?,?,?,?,?,'ADM-006',current_timestamp)",
                    grupo.getEmpresaId(), grupo.getId(), operacao, json.writeValueAsString(valores.keySet()), json.writeValueAsString(valores), responsavel.get().getId());
        } catch (JsonProcessingException erro) { throw new IllegalStateException("Falha ao auditar grupo", erro); }
    }

    @Transactional(readOnly = true)
    public Page<GrupoUsuarioAlteracaoResponse> historico(Long id, int pagina, int tamanho) {
        GrupoUsuario grupo = obterGrupo(id);
        if (pagina < 0 || !List.of(20, 50, 100).contains(tamanho)) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Paginação inválida");
        Pageable pageable = PageRequest.of(pagina, tamanho);
        Long total = jdbc.queryForObject("select count(*) from logs_alteracoes where empresa_id=? and tabela_afetada='grupos_usuarios' and registro_id=? and contexto_operacao='ADM-006'", Long.class, grupo.getEmpresaId(), id);
        List<GrupoUsuarioAlteracaoResponse> conteudo = jdbc.query("select operacao,campos_alterados,valores_novos,usuario_responsavel,data_alteracao from logs_alteracoes where empresa_id=? and tabela_afetada='grupos_usuarios' and registro_id=? and contexto_operacao='ADM-006' order by data_alteracao desc,id desc limit ? offset ?",
                (rs, linha) -> new GrupoUsuarioAlteracaoResponse(rs.getString(1), rs.getString(2), rs.getString(3), rs.getLong(4), rs.getTimestamp(5).toLocalDateTime()),
                grupo.getEmpresaId(), id, tamanho, pageable.getOffset());
        return new org.springframework.data.domain.PageImpl<>(conteudo, pageable, total == null ? 0 : total);
    }
}
