package com.neritech.saas.portalCliente.notificacao;

import com.neritech.saas.portalCliente.auth.PortalEscopo;
import com.neritech.saas.portalCliente.auth.PortalTokens;
import com.neritech.saas.portalCliente.auth.PortalOutboxService;
import com.neritech.saas.portalCliente.preferencia.PortalPreferenciasService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Service
public class PortalNotificacoesService {
    private static final int TAMANHO_MAXIMO = 50;
    private static final Set<String> FINALIDADES = Set.of("AGENDAMENTO", "ORCAMENTO", "SERVICO", "RETIRADA", "MANUTENCAO");

    private final JdbcTemplate jdbc;
    private final PortalTokens tokens;
    private final PortalPreferenciasService preferencias;
    private final PortalOutboxService outbox;

    public PortalNotificacoesService(JdbcTemplate jdbc, PortalTokens tokens,
                                     PortalPreferenciasService preferencias, PortalOutboxService outbox) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.preferencias = preferencias;
        this.outbox = outbox;
    }

    @Transactional
    public int registrarEventoOperacional(long empresaId, long clienteId, String finalidade,
                                          String chaveEvento, String titulo, String mensagem,
                                          String recursoTipo, String recursoId) {
        validarEvento(empresaId, clienteId, finalidade, chaveEvento, titulo, mensagem, recursoTipo, recursoId);
        List<VinculoDestinatario> destinatarios = jdbc.query("""
                SELECT v.id AS vinculo_id, v.conta_id, c.email_normalizado
                FROM public.vinculos_portal v
                JOIN public.contas_portal c ON c.id=v.conta_id
                JOIN public.empresa e ON e.id=v.empresa_id
                JOIN public.cliente cl ON cl.id=v.cliente_id AND cl.empresa_id=v.empresa_id
                WHERE v.empresa_id=? AND v.cliente_id=? AND v.estado='ATIVO'
                  AND c.estado='ATIVA' AND e.ativo
                ORDER BY v.id
                """, (rs, row) -> new VinculoDestinatario(rs.getLong("vinculo_id"),
                rs.getLong("conta_id"), rs.getString("email_normalizado")), empresaId, clienteId);

        int eventosRegistrados = 0;
        for (VinculoDestinatario destinatario : destinatarios) {
            boolean portalHabilitado = preferencias.habilitada(destinatario.contaId(), finalidade, "PORTAL");
            boolean emailHabilitado = preferencias.habilitada(destinatario.contaId(), finalidade, "EMAIL");
            String chaveVinculo = tokens.hmac("PORTAL_NOTIFICACAO_IDEMPOTENCIA",
                    finalidade + ":" + chaveEvento + ":VINCULO:" + destinatario.vinculoId());

            if (portalHabilitado) {
                jdbc.update("""
                        INSERT INTO public.notificacoes_portal
                            (vinculo_id, finalidade, chave_idempotencia, titulo, mensagem, recurso_tipo, recurso_id)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT (vinculo_id, chave_idempotencia) DO NOTHING
                        """, destinatario.vinculoId(), finalidade, chaveVinculo, titulo.trim(), mensagem.trim(),
                        recursoTipo, recursoId);
            }
            if (emailHabilitado) {
                outbox.enfileirarNotificacaoOperacional(destinatario.vinculoId(), destinatario.contaId(),
                        destinatario.email(), finalidade, chaveEvento, titulo.trim(), mensagem.trim(), recursoTipo, recursoId);
            }
            if (portalHabilitado || emailHabilitado) eventosRegistrados++;
        }
        return eventosRegistrados;
    }

    @Transactional(readOnly = true)
    public boolean possuiVinculoAtivo(long empresaId, long clienteId) {
        Boolean ativo = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1
                    FROM public.vinculos_portal v
                    JOIN public.contas_portal c ON c.id=v.conta_id
                    JOIN public.empresa e ON e.id=v.empresa_id
                    WHERE v.empresa_id=? AND v.cliente_id=? AND v.estado='ATIVO'
                      AND c.estado='ATIVA' AND e.ativo
                )
                """, Boolean.class, empresaId, clienteId);
        return Boolean.TRUE.equals(ativo);
    }

    @Transactional(readOnly = true)
    public PortalNotificacoesPaginaResposta listar(PortalEscopo escopo, int page, int size, Boolean lida) {
        if (page < 0 || size < 1 || size > TAMANHO_MAXIMO) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parâmetros de paginação inválidos.");
        }
        long offset;
        try {
            offset = Math.multiplyExact((long) page, size);
        } catch (ArithmeticException invalido) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Página fora do limite permitido.");
        }
        String filtroLida = lida == null ? "" : " AND (n.lida_em IS NOT NULL)=?";
        List<Object> argumentos = new ArrayList<>(List.of(escopo.vinculoId(), escopo.contaId()));
        if (lida != null) argumentos.add(lida);
        Long total = jdbc.queryForObject("""
                SELECT count(*)
                FROM public.notificacoes_portal n
                JOIN public.vinculos_portal v ON v.id=n.vinculo_id
                JOIN public.contas_portal c ON c.id=v.conta_id
                WHERE n.vinculo_id=? AND v.conta_id=? AND v.estado='ATIVO' AND c.estado='ATIVA'
                """ + filtroLida, Long.class, argumentos.toArray());

        argumentos.add(size);
        argumentos.add(offset);
        List<PortalNotificacaoResposta> items = jdbc.query("""
                SELECT n.id, n.titulo, n.mensagem, n.criada_em, n.lida_em,
                       n.recurso_tipo, n.recurso_id
                FROM public.notificacoes_portal n
                JOIN public.vinculos_portal v ON v.id=n.vinculo_id
                JOIN public.contas_portal c ON c.id=v.conta_id
                WHERE n.vinculo_id=? AND v.conta_id=? AND v.estado='ATIVO' AND c.estado='ATIVA'
                """ + filtroLida + " ORDER BY n.criada_em DESC, n.id DESC LIMIT ? OFFSET ?",
                this::mapear, argumentos.toArray());
        return new PortalNotificacoesPaginaResposta(items, page, size, total == null ? 0 : total);
    }

    @Transactional
    public void marcarLida(PortalEscopo escopo, long notificacaoId) {
        if (notificacaoId < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma notificação válida.");
        }
        int alteradas = jdbc.update("""
                UPDATE public.notificacoes_portal n
                SET lida_em=COALESCE(n.lida_em, CURRENT_TIMESTAMP)
                FROM public.vinculos_portal v
                JOIN public.contas_portal c ON c.id=v.conta_id
                WHERE n.id=? AND n.vinculo_id=? AND v.id=n.vinculo_id AND v.conta_id=?
                  AND v.estado='ATIVO' AND c.estado='ATIVA'
                """, notificacaoId, escopo.vinculoId(), escopo.contaId());
        if (alteradas != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notificação não encontrada neste vínculo.");
        }
    }

    private PortalNotificacaoResposta mapear(ResultSet rs, int row) throws SQLException {
        Timestamp criadaEm = rs.getTimestamp("criada_em");
        return new PortalNotificacaoResposta(Long.toString(rs.getLong("id")), rs.getString("titulo"),
                rs.getString("mensagem"), criadaEm.toInstant(), rs.getTimestamp("lida_em") != null,
                rs.getString("recurso_tipo"), rs.getString("recurso_id"));
    }

    private void validarEvento(long empresaId, long clienteId, String finalidade, String chaveEvento,
                               String titulo, String mensagem, String recursoTipo, String recursoId) {
        if (empresaId < 1 || clienteId < 1 || !FINALIDADES.contains(finalidade)
                || chaveEvento == null || chaveEvento.isBlank() || chaveEvento.length() > 240
                || titulo == null || titulo.isBlank() || titulo.trim().length() > 160
                || mensagem == null || mensagem.isBlank() || mensagem.trim().length() > 1000
                || (recursoTipo != null && recursoTipo.length() > 60)
                || (recursoId != null && recursoId.length() > 80)) {
            throw new IllegalArgumentException("Evento operacional do Portal inválido.");
        }
    }

    private record VinculoDestinatario(long vinculoId, long contaId, String email) { }
}
