package com.neritech.saas.informativos.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.comunicacao.domain.NotificacaoSistema;
import com.neritech.saas.comunicacao.domain.enums.Prioridade;
import com.neritech.saas.comunicacao.domain.enums.TipoNotificacao;
import com.neritech.saas.comunicacao.repository.NotificacaoSistemaRepository;
import com.neritech.saas.gestaoUsuarios.domain.GrupoUsuario;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.informativos.domain.Informativo;
import com.neritech.saas.informativos.domain.InformativoDestinatario;
import com.neritech.saas.informativos.dto.InformativoOpcoesResponse;
import com.neritech.saas.informativos.dto.InformativoRequest;
import com.neritech.saas.informativos.dto.InformativoResponse;
import com.neritech.saas.informativos.repository.InformativoDestinatarioRepository;
import com.neritech.saas.informativos.repository.InformativoRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class InformativoService {
    private final InformativoRepository informativos;
    private final InformativoDestinatarioRepository destinatarios;
    private final UsuarioRepository usuarios;
    private final GrupoUsuarioRepository grupos;
    private final NotificacaoSistemaRepository notificacoes;

    @Transactional(readOnly = true)
    public List<InformativoResponse> listar(String mensagem, Long criadorId, LocalDate data) {
        Long empresaId = TenantAccess.requireCurrent();
        String busca = mensagem == null ? "" : mensagem.trim().toLowerCase(Locale.ROOT);
        return informativos.findAllByEmpresaIdOrderByDataInformativoDescIdDesc(empresaId).stream()
                .filter(item -> busca.isEmpty() || item.getMensagem().toLowerCase(Locale.ROOT).contains(busca))
                .filter(item -> criadorId == null || criadorId.equals(item.getCriadorId()))
                .filter(item -> data == null || data.equals(item.getDataInformativo()))
                .map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public InformativoResponse obter(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        return informativos.findByIdAndEmpresaId(id, empresaId).map(this::resposta)
                .orElseThrow(() -> new EntityNotFoundException("Informativo não encontrado"));
    }

    @Transactional(readOnly = true)
    public InformativoOpcoesResponse opcoes() {
        Long empresaId = TenantAccess.requireCurrent();
        List<GrupoUsuario> gruposAtivos = grupos.findAllByEmpresaId(empresaId).stream()
                .filter(g -> Boolean.TRUE.equals(g.getAtivo())).toList();
        Set<Long> idsGrupos = gruposAtivos.stream().map(GrupoUsuario::getId).collect(Collectors.toSet());
        var usuariosAtivos = usuarios.findAllByEmpresaId(empresaId).stream()
                .filter(u -> Boolean.TRUE.equals(u.getAtivo()) && !Boolean.TRUE.equals(u.getBloqueado()))
                .filter(u -> u.getGrupo() != null && idsGrupos.contains(u.getGrupo().getId()))
                .sorted(Comparator.comparing(Usuario::getNomeCompleto, String.CASE_INSENSITIVE_ORDER)).toList();
        return new InformativoOpcoesResponse(
                usuariosAtivos.stream().map(u -> new InformativoOpcoesResponse.UsuarioOpcao(
                        u.getId(), u.getNomeCompleto(), u.getGrupo().getId(), u.getGrupo().getDescricao())).toList(),
                gruposAtivos.stream().sorted(Comparator.comparing(GrupoUsuario::getDescricao, String.CASE_INSENSITIVE_ORDER))
                        .map(g -> new InformativoOpcoesResponse.GrupoOpcao(g.getId(), g.getDescricao())).toList());
    }

    public InformativoResponse criar(InformativoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        Usuario criador = usuarioAtual(empresaId);
        Usuario responsavel = usuarios.findByIdAndEmpresaId(request.responsavelId(), empresaId)
                .filter(u -> Boolean.TRUE.equals(u.getAtivo()) && !Boolean.TRUE.equals(u.getBloqueado()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Responsável inválido"));
        List<GrupoUsuario> gruposSelecionados = request.grupoIds() == null ? List.of() : request.grupoIds().stream()
                .distinct().map(id -> grupos.findByIdAndEmpresaId(id, empresaId)
                        .filter(g -> Boolean.TRUE.equals(g.getAtivo()))
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Grupo inválido")))
                .toList();
        Map<Long, Usuario> alvos = usuarios.findAllByEmpresaId(empresaId).stream()
                .filter(u -> Boolean.TRUE.equals(u.getAtivo()) && !Boolean.TRUE.equals(u.getBloqueado()))
                .filter(u -> u.getGrupo() != null && gruposSelecionados.stream().anyMatch(g -> g.getId().equals(u.getGrupo().getId())))
                .collect(Collectors.toMap(Usuario::getId, Function.identity()));
        for (Long id : request.usuarioIds().stream().distinct().toList()) {
            Usuario usuario = usuarios.findByIdAndEmpresaId(id, empresaId)
                    .filter(u -> Boolean.TRUE.equals(u.getAtivo()) && !Boolean.TRUE.equals(u.getBloqueado()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Destinatário inválido"));
            alvos.put(usuario.getId(), usuario);
        }
        if (alvos.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecione pelo menos um destinatário");

        Informativo informativo = new Informativo();
        informativo.setEmpresaId(empresaId);
        informativo.setDataInformativo(request.data());
        informativo.setMensagem(request.mensagem().trim());
        informativo.setCriadorId(criador.getId());
        informativo.setResponsavelId(responsavel.getId());
        informativo = informativos.save(informativo);
        Map<Long, Long> grupoPorUsuario = new HashMap<>();
        for (Usuario usuario : alvos.values()) {
            if (usuario.getGrupo() != null && gruposSelecionados.stream().anyMatch(g -> g.getId().equals(usuario.getGrupo().getId())))
                grupoPorUsuario.put(usuario.getId(), usuario.getGrupo().getId());
            InformativoDestinatario vinculo = new InformativoDestinatario();
            vinculo.setEmpresaId(empresaId);
            vinculo.setInformativoId(informativo.getId());
            vinculo.setUsuarioId(usuario.getId());
            vinculo.setGrupoId(grupoPorUsuario.get(usuario.getId()));
            destinatarios.save(vinculo);

            NotificacaoSistema notificacao = new NotificacaoSistema();
            notificacao.setEmpresaId(empresaId);
            notificacao.setUsuarioDestinatarioId(usuario.getId());
            notificacao.setTipoNotificacao(TipoNotificacao.INFO);
            notificacao.setCategoria("INFORMATIVO");
            notificacao.setTitulo("Novo informativo");
            notificacao.setMensagem(informativo.getMensagem());
            notificacao.setPrioridade(Prioridade.NORMAL);
            notificacao.setOrigemSistema("INFORMATIVOS");
            notificacoes.save(notificacao);
        }
        return resposta(informativo);
    }

    public void excluir(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        Informativo informativo = informativos.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Informativo não encontrado"));
        destinatarios.deleteAllByInformativoIdAndEmpresaId(informativo.getId(), empresaId);
        informativos.delete(informativo);
    }

    private Usuario usuarioAtual(Long empresaId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return usuarios.findByEmailIgnoreCaseAndEmpresaId(auth.getName(), empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário fora da empresa"));
    }

    private InformativoResponse resposta(Informativo informativo) {
        Long empresaId = informativo.getEmpresaId();
        Map<Long, String> nomesUsuarios = usuarios.findNomesCompletosByIdsAndEmpresaId(
                        List.of(informativo.getCriadorId(), informativo.getResponsavelId()), empresaId)
                .stream().collect(Collectors.toMap(linha -> (Long) linha[0], linha -> (String) linha[1]));
        List<InformativoResponse.Destinatario> listaDestinatarios = destinatarios
                .findAllByInformativoIdAndEmpresaId(informativo.getId(), empresaId).stream().map(v -> {
                    Usuario usuario = usuarios.findByIdAndEmpresaId(v.getUsuarioId(), empresaId).orElse(null);
                    String grupoNome = v.getGrupoId() == null ? null : grupos.findByIdAndEmpresaId(v.getGrupoId(), empresaId)
                            .map(GrupoUsuario::getDescricao).orElse(null);
                    return new InformativoResponse.Destinatario(v.getUsuarioId(), usuario == null ? "" : usuario.getNomeCompleto(), v.getGrupoId(), grupoNome);
                }).toList();
        return new InformativoResponse(informativo.getId(), informativo.getDataInformativo(), informativo.getCriadorId(),
                nomesUsuarios.getOrDefault(informativo.getCriadorId(), ""), informativo.getResponsavelId(),
                nomesUsuarios.getOrDefault(informativo.getResponsavelId(), ""), informativo.getMensagem(), listaDestinatarios);
    }
}
