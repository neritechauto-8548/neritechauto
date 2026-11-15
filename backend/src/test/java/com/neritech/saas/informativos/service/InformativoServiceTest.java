package com.neritech.saas.informativos.service;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.comunicacao.repository.NotificacaoSistemaRepository;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.informativos.domain.Informativo;
import com.neritech.saas.informativos.domain.InformativoDestinatario;
import com.neritech.saas.informativos.dto.InformativoRequest;
import com.neritech.saas.informativos.repository.InformativoDestinatarioRepository;
import com.neritech.saas.informativos.repository.InformativoRepository;
import com.neritech.saas.gestaoUsuarios.repository.GrupoUsuarioRepository;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class InformativoServiceTest {
    private final InformativoRepository informativos = mock(InformativoRepository.class);
    private final InformativoDestinatarioRepository destinatarios = mock(InformativoDestinatarioRepository.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final GrupoUsuarioRepository grupos = mock(GrupoUsuarioRepository.class);
    private final NotificacaoSistemaRepository notificacoes = mock(NotificacaoSistemaRepository.class);
    private final InformativoService service = new InformativoService(informativos, destinatarios, usuarios, grupos, notificacoes);

    @AfterEach void limparTenant() { TenantContext.clear(); SecurityContextHolder.clearContext(); }

    @Test void filtraListagemPorMensagemCriadorDataEEmpresa() {
        TenantContext.setCurrentTenant(7L);
        Informativo corresponde = informativo(1L, 7L, 3L, LocalDate.of(2026, 11, 4), "feliz feriado");
        Informativo outroTexto = informativo(2L, 7L, 3L, LocalDate.of(2026, 11, 4), "aviso de horário");
        when(informativos.findAllByEmpresaIdOrderByDataInformativoDescIdDesc(7L)).thenReturn(List.of(corresponde, outroTexto));
        when(usuarios.findNomesCompletosByIdsAndEmpresaId(anyCollection(), eq(7L)))
                .thenReturn(List.<Object[]>of(new Object[]{3L, "Comercial"}));
        when(destinatarios.findAllByInformativoIdAndEmpresaId(anyLong(), eq(7L))).thenReturn(List.of());

        var resultado = service.listar("feriado", 3L, LocalDate.of(2026, 11, 4));

        assertEquals(1, resultado.size());
        assertEquals(corresponde.getId(), resultado.getFirst().id());
        verify(informativos).findAllByEmpresaIdOrderByDataInformativoDescIdDesc(7L);
        verify(informativos, never()).findAllByEmpresaIdOrderByDataInformativoDescIdDesc(8L);
    }

    @Test void criaInformativoEGravaDestinatarioNoTenantAutenticado() {
        TenantContext.setCurrentTenant(7L);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("autora@empresa.test", "senha", List.of()));
        Usuario autora = usuario(1L, "Autora");
        Usuario responsavel = usuario(3L, "Responsável");
        Usuario destinatario = usuario(4L, "Comercial");
        when(usuarios.findByEmailIgnoreCaseAndEmpresaId("autora@empresa.test", 7L)).thenReturn(java.util.Optional.of(autora));
        when(usuarios.findByIdAndEmpresaId(3L, 7L)).thenReturn(java.util.Optional.of(responsavel));
        when(usuarios.findByIdAndEmpresaId(4L, 7L)).thenReturn(java.util.Optional.of(destinatario));
        when(usuarios.findAllByEmpresaId(7L)).thenReturn(List.of());
        when(grupos.findAllByEmpresaId(7L)).thenReturn(List.of());
        when(informativos.save(any(Informativo.class))).thenAnswer(inv -> {
            Informativo salvo = inv.getArgument(0); salvo.setId(20L); return salvo;
        });
        when(usuarios.findNomesCompletosByIdsAndEmpresaId(anyCollection(), eq(7L)))
                .thenReturn(List.<Object[]>of(new Object[]{1L, "Autora"}, new Object[]{3L, "Responsável"}));
        InformativoDestinatario vinculo = new InformativoDestinatario();
        vinculo.setEmpresaId(7L); vinculo.setInformativoId(20L); vinculo.setUsuarioId(4L);
        when(destinatarios.findAllByInformativoIdAndEmpresaId(20L, 7L)).thenReturn(List.of(vinculo));

        var resultado = service.criar(new InformativoRequest(LocalDate.of(2026, 11, 4), 3L,
                "  feliz feriado  ", List.of(), List.of(4L)));

        assertEquals("feliz feriado", resultado.mensagem());
        assertEquals("Autora", resultado.criadorNome());
        assertEquals(4L, resultado.destinatarios().getFirst().usuarioId());
        verify(informativos).save(argThat(i -> i.getEmpresaId().equals(7L) && i.getCriadorId().equals(1L)));
        verify(destinatarios).save(argThat(v -> v.getEmpresaId().equals(7L) && v.getInformativoId().equals(20L) && v.getUsuarioId().equals(4L)));
        verify(notificacoes).save(argThat(n -> n.getEmpresaId().equals(7L) && n.getUsuarioDestinatarioId().equals(4L)
                && n.getCategoria().equals("INFORMATIVO") && n.getMensagem().equals("feliz feriado")));
    }

    @Test void excluiSomenteRegistroDoTenantESeusDestinatarios() {
        TenantContext.setCurrentTenant(7L);
        Informativo item = informativo(20L, 7L, 1L, LocalDate.of(2026, 11, 4), "aviso");
        when(informativos.findByIdAndEmpresaId(20L, 7L)).thenReturn(java.util.Optional.of(item));

        service.excluir(20L);

        verify(destinatarios).deleteAllByInformativoIdAndEmpresaId(20L, 7L);
        verify(informativos).delete(item);
    }

    private Informativo informativo(Long id, Long empresaId, Long criadorId, LocalDate data, String mensagem) {
        Informativo item = new Informativo();
        item.setId(id);
        item.setEmpresaId(empresaId);
        item.setDataInformativo(data);
        item.setCriadorId(criadorId);
        item.setResponsavelId(criadorId);
        item.setMensagem(mensagem);
        return item;
    }

    private Usuario usuario(Long id, String nome) {
        Usuario usuario = mock(Usuario.class);
        when(usuario.getId()).thenReturn(id);
        when(usuario.getNomeCompleto()).thenReturn(nome);
        when(usuario.getAtivo()).thenReturn(true);
        when(usuario.getBloqueado()).thenReturn(false);
        return usuario;
    }
}
