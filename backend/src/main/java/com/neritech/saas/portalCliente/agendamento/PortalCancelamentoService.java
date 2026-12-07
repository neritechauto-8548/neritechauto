package com.neritech.saas.portalCliente.agendamento;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.portalCliente.auth.PortalEscopo;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PortalCancelamentoService {
    private static final ZoneId ZONA_NEGOCIO = ZoneId.of("America/Sao_Paulo");
    private static final String SELECT_PORTAL = """
            select c.id, c.agendamento_id, c.veiculo_id, a.numero_agendamento, v.placa,
                   a.servicos_solicitados, c.status, a.data_agendamento, a.hora_inicio, a.hora_fim,
                   c.observacao_cliente, c.solicitado_em, c.resolvido_em, c.versao
            from public.agd_cancelamentos_portal c
            join public.agd_agendamentos a on a.id=c.agendamento_id and a.empresa_id=c.empresa_id
                                          and a.cliente_id=c.cliente_id
            join public.veiculos v on v.id=c.veiculo_id and v.empresa_id=c.empresa_id
            """;
    private static final String SELECT_OFICINA = """
            select c.id, c.agendamento_id, c.cliente_id,
                   coalesce(nullif(cl.nome_completo,''), nullif(cl.nome_fantasia,''), cl.razao_social) nome_cliente,
                   c.veiculo_id, v.placa, a.numero_agendamento, a.servicos_solicitados,
                   a.data_agendamento, a.hora_inicio, a.hora_fim, c.observacao_cliente,
                   c.status, c.solicitado_em, c.resolvido_em, c.versao
            from public.agd_cancelamentos_portal c
            join public.agd_agendamentos a on a.id=c.agendamento_id and a.empresa_id=c.empresa_id
                                          and a.cliente_id=c.cliente_id
            join public.cliente cl on cl.id=c.cliente_id and cl.empresa_id=c.empresa_id
            join public.veiculos v on v.id=c.veiculo_id and v.empresa_id=c.empresa_id
            """;

    private final JdbcTemplate jdbc;

    public PortalCancelamentoService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public List<PortalCancelamentoResposta> listarPortal(PortalEscopo escopo) {
        return jdbc.query(SELECT_PORTAL + " where c.empresa_id=? and c.cliente_id=? and c.conta_portal_id=? "
                        + "and c.vinculo_portal_id=? order by c.solicitado_em desc, c.id desc limit 100",
                (rs, row) -> portal(rs), escopo.empresaId(), escopo.clienteId(), escopo.contaId(), escopo.vinculoId());
    }

    @Transactional
    public PortalCancelamentoResposta solicitar(PortalEscopo escopo, PortalPrincipal principal,
            long agendamentoId, PortalCancelamentoRequest request) {
        travarAgenda(escopo.empresaId());
        LocalDate hoje = LocalDate.now(ZONA_NEGOCIO);
        LocalTime agora = LocalTime.now(ZONA_NEGOCIO);
        Agendamento alvo = jdbc.query("""
                select a.id, a.veiculo_id, a.status
                from public.agd_agendamentos a
                join public.veiculos v on v.id=a.veiculo_id and v.empresa_id=a.empresa_id
                                      and v.cliente_id=a.cliente_id
                where a.id=? and a.empresa_id=? and a.cliente_id=?
                  and a.status in ('AGENDADO','CONFIRMADO')
                  and (a.data_agendamento>? or (a.data_agendamento=? and a.hora_inicio>?))
                for update of a
                """, (rs, row) -> new Agendamento(rs.getLong("id"), rs.getLong("veiculo_id"), rs.getString("status")),
                agendamentoId, escopo.empresaId(), escopo.clienteId(), hoje, hoje, agora)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Agendamento futuro não encontrado."));

        Boolean reagendamentoAberto = jdbc.queryForObject("""
                select exists(select 1 from public.agd_reagendamentos
                    where agendamento_original_id=? and empresa_id=?
                      and estado_portal in ('SOLICITADO','CONTRAPROPOSTO'))
                """, Boolean.class, agendamentoId, escopo.empresaId());
        if (Boolean.TRUE.equals(reagendamentoAberto)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Existe um reagendamento em análise para este compromisso. Aguarde a resposta da oficina.");
        }
        Boolean cancelamentoAberto = jdbc.queryForObject("""
                select exists(select 1 from public.agd_cancelamentos_portal
                    where agendamento_id=? and empresa_id=? and status='SOLICITADO')
                """, Boolean.class, agendamentoId, escopo.empresaId());
        if (Boolean.TRUE.equals(cancelamentoAberto)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Já existe um pedido de cancelamento em análise para este compromisso.");
        }

        String observacao = request == null || request.observacao() == null || request.observacao().isBlank()
                ? null : request.observacao().trim();
        Long id = jdbc.queryForObject("""
                insert into public.agd_cancelamentos_portal
                    (agendamento_id, empresa_id, cliente_id, veiculo_id, conta_portal_id,
                     vinculo_portal_id, status, observacao_cliente)
                values (?, ?, ?, ?, ?, ?, 'SOLICITADO', ?)
                returning id
                """, Long.class, alvo.id(), escopo.empresaId(), escopo.clienteId(), alvo.veiculoId(),
                principal.contaId(), escopo.vinculoId(), observacao);
        return obterPortal(escopo, id);
    }

    @Transactional(readOnly = true)
    public List<PortalCancelamentoOficinaResposta> listarOficina() {
        long empresaId = TenantAccess.requireCurrent();
        return jdbc.query(SELECT_OFICINA + " where c.empresa_id=? and c.status='SOLICITADO' "
                        + "order by c.solicitado_em, c.id limit 100",
                (rs, row) -> oficina(rs), empresaId);
    }

    @Transactional
    public PortalCancelamentoOficinaResposta confirmar(long id) {
        long empresaId = TenantAccess.requireCurrent();
        travarAgenda(empresaId);
        Cancelamento cancelamento = bloquearOficina(empresaId, id);
        if (!"SOLICITADO".equals(cancelamento.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este pedido de cancelamento já foi tratado.");
        }
        int agendaAtualizada = jdbc.update("""
                update public.agd_agendamentos
                set status='CANCELADO', data_atualizacao=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and cliente_id=? and status in ('AGENDADO','CONFIRMADO')
                """, cancelamento.agendamentoId(), empresaId, cancelamento.clienteId());
        if (agendaAtualizada != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O compromisso já foi alterado. Atualize os pedidos antes de confirmar.");
        }
        int pedidoAtualizado = jdbc.update("""
                update public.agd_cancelamentos_portal
                set status='CANCELADO', resolvido_em=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and status='SOLICITADO' and versao=?
                """, id, empresaId, cancelamento.versao());
        if (pedidoAtualizado != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O pedido foi atualizado. Recarregue a lista.");
        }
        return obterOficina(empresaId, id);
    }

    @Transactional
    public PortalCancelamentoOficinaResposta recusar(long id) {
        long empresaId = TenantAccess.requireCurrent();
        travarAgenda(empresaId);
        Cancelamento cancelamento = bloquearOficina(empresaId, id);
        if (!"SOLICITADO".equals(cancelamento.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este pedido de cancelamento já foi tratado.");
        }
        int atualizado = jdbc.update("""
                update public.agd_cancelamentos_portal
                set status='RECUSADO', resolvido_em=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and status='SOLICITADO' and versao=?
                """, id, empresaId, cancelamento.versao());
        if (atualizado != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O pedido foi atualizado. Recarregue a lista.");
        }
        return obterOficina(empresaId, id);
    }

    private Cancelamento bloquearOficina(long empresaId, long id) {
        return jdbc.query("""
                select c.id, c.agendamento_id, c.cliente_id, c.status, c.versao
                from public.agd_cancelamentos_portal c
                join public.agd_agendamentos a on a.id=c.agendamento_id and a.empresa_id=c.empresa_id
                                              and a.cliente_id=c.cliente_id
                where c.id=? and c.empresa_id=?
                for update of c, a
                """, (rs, row) -> new Cancelamento(rs.getLong("id"), rs.getLong("agendamento_id"),
                rs.getLong("cliente_id"), rs.getString("status"), rs.getInt("versao")), id, empresaId)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Pedido de cancelamento não encontrado."));
    }

    private PortalCancelamentoResposta obterPortal(PortalEscopo escopo, long id) {
        return jdbc.query(SELECT_PORTAL + " where c.id=? and c.empresa_id=? and c.cliente_id=? "
                        + "and c.conta_portal_id=? and c.vinculo_portal_id=?",
                (rs, row) -> portal(rs), id, escopo.empresaId(), escopo.clienteId(), escopo.contaId(), escopo.vinculoId())
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Pedido de cancelamento não encontrado."));
    }

    private PortalCancelamentoOficinaResposta obterOficina(long empresaId, long id) {
        return jdbc.query(SELECT_OFICINA + " where c.id=? and c.empresa_id=?",
                (rs, row) -> oficina(rs), id, empresaId).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Pedido de cancelamento não encontrado."));
    }

    private PortalCancelamentoResposta portal(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new PortalCancelamentoResposta(Long.toString(rs.getLong("id")),
                Long.toString(rs.getLong("agendamento_id")), Long.toString(rs.getLong("veiculo_id")),
                rs.getString("numero_agendamento"), rs.getString("placa"), rs.getString("servicos_solicitados"),
                rs.getString("status"), rs.getObject("data_agendamento", LocalDate.class),
                rs.getObject("hora_inicio", LocalTime.class), rs.getObject("hora_fim", LocalTime.class),
                rs.getString("observacao_cliente"), rs.getObject("solicitado_em", OffsetDateTime.class),
                rs.getObject("resolvido_em", OffsetDateTime.class), rs.getInt("versao"));
    }

    private PortalCancelamentoOficinaResposta oficina(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new PortalCancelamentoOficinaResposta(rs.getLong("id"), rs.getLong("agendamento_id"),
                rs.getLong("cliente_id"), rs.getString("nome_cliente"), rs.getLong("veiculo_id"),
                rs.getString("placa"), rs.getString("numero_agendamento"), rs.getString("servicos_solicitados"),
                rs.getObject("data_agendamento", LocalDate.class), rs.getObject("hora_inicio", LocalTime.class),
                rs.getObject("hora_fim", LocalTime.class), rs.getString("observacao_cliente"),
                rs.getString("status"), rs.getObject("solicitado_em", OffsetDateTime.class),
                rs.getObject("resolvido_em", OffsetDateTime.class), rs.getInt("versao"));
    }

    private void travarAgenda(long empresaId) {
        jdbc.queryForObject("select id from public.empresa where id=? for update", Long.class, empresaId);
    }

    private record Agendamento(long id, long veiculoId, String status) {}
    private record Cancelamento(long id, long agendamentoId, long clienteId, String status, int versao) {}
}
