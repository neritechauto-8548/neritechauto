package com.neritech.saas.portalCliente.agendamento;

import com.neritech.saas.agendamento.domain.enums.CanalAgendamento;
import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import com.neritech.saas.agendamento.dto.AgendamentoRequest;
import com.neritech.saas.agendamento.service.AgendamentoService;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.portalCliente.auth.PortalEscopo;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PortalReagendamentoService {
    private static final ZoneId ZONA_NEGOCIO = ZoneId.of("America/Sao_Paulo");

    private static final String CONSULTA_PORTAL = """
            select r.id, r.agendamento_original_id, r.veiculo_id, r.estado_portal,
                   r.data_original, r.hora_original, a.hora_fim as hora_fim_original,
                   r.data_preferida, r.hora_preferida, r.descricao_motivo, r.observacoes,
                   r.data_novo, r.hora_novo, r.hora_fim_novo, r.contraproposta_expira_em,
                   r.agendamento_novo_id, r.solicitada_em, r.versao
            from public.agd_reagendamentos r
            join public.agd_agendamentos a
              on a.id=r.agendamento_original_id and a.empresa_id=r.empresa_id and a.cliente_id=r.cliente_id
            """;

    private static final String CONSULTA_OFICINA = """
            select r.id, r.cliente_id,
                   coalesce(nullif(c.nome_completo,''), nullif(c.nome_fantasia,''), c.razao_social) as nome_cliente,
                   r.veiculo_id, v.placa, a.servicos_solicitados,
                   r.estado_portal, r.data_original, r.hora_original, a.hora_fim as hora_fim_original,
                   r.data_preferida, r.hora_preferida, r.descricao_motivo, r.observacoes,
                   r.data_novo, r.hora_novo, r.hora_fim_novo, r.contraproposta_expira_em,
                   r.agendamento_novo_id, r.versao
            from public.agd_reagendamentos r
            join public.agd_agendamentos a
              on a.id=r.agendamento_original_id and a.empresa_id=r.empresa_id and a.cliente_id=r.cliente_id
            join public.cliente c on c.id=r.cliente_id and c.empresa_id=r.empresa_id
            join public.veiculos v on v.id=r.veiculo_id and v.empresa_id=r.empresa_id and v.cliente_id=r.cliente_id
            """;

    private static final String BLOQUEIO = """
            select r.id, r.agendamento_original_id, r.empresa_id, r.cliente_id, r.veiculo_id,
                   r.conta_portal_id, r.vinculo_portal_id, r.estado_portal, r.versao,
                   r.data_original, r.hora_original, r.data_preferida, r.hora_preferida,
                   r.data_novo, r.hora_novo, r.hora_fim_novo, r.contraproposta_expira_em,
                   a.status as status_original, a.data_agendamento as data_atual_original,
                   a.hora_inicio as hora_atual_original, a.hora_fim as hora_fim_atual_original,
                   a.versao as versao_original, a.tipo_agendamento_id,
                   a.servicos_solicitados, a.problema_relatado, a.observacoes_cliente
            from public.agd_reagendamentos r
            join public.agd_agendamentos a
              on a.id=r.agendamento_original_id and a.empresa_id=r.empresa_id and a.cliente_id=r.cliente_id
            where r.id=? and r.empresa_id=?
            """;

    private final JdbcTemplate jdbc;
    private final AgendamentoService agendamentoService;

    public PortalReagendamentoService(JdbcTemplate jdbc, AgendamentoService agendamentoService) {
        this.jdbc = jdbc;
        this.agendamentoService = agendamentoService;
    }

    @Transactional(readOnly = true)
    public List<PortalAgendamentoCompromissoResposta> listarCompromissos(PortalEscopo escopo) {
        LocalDate hoje = LocalDate.now(ZONA_NEGOCIO);
        LocalTime agora = LocalTime.now(ZONA_NEGOCIO);
        return jdbc.query("""
                select a.id, a.numero_agendamento, a.veiculo_id, v.placa, a.data_agendamento,
                       a.hora_inicio, a.hora_fim, a.status, a.servicos_solicitados,
                       exists (select 1 from public.agd_reagendamentos r
                               where r.agendamento_original_id=a.id and r.empresa_id=a.empresa_id
                                 and r.cliente_id=a.cliente_id
                                 and r.estado_portal in ('SOLICITADO','CONTRAPROPOSTO')) as reagendamento_em_aberto
                from public.agd_agendamentos a
                join public.veiculos v on v.id=a.veiculo_id and v.empresa_id=a.empresa_id
                                      and v.cliente_id=a.cliente_id
                where a.empresa_id=? and a.cliente_id=? and a.status in ('AGENDADO','CONFIRMADO')
                  and (a.data_agendamento>? or (a.data_agendamento=? and a.hora_inicio>?))
                order by a.data_agendamento, a.hora_inicio, a.id limit 100
                """, (rs, row) -> new PortalAgendamentoCompromissoResposta(
                Long.toString(rs.getLong("id")), rs.getString("numero_agendamento"),
                Long.toString(rs.getLong("veiculo_id")), rs.getString("placa"),
                rs.getObject("data_agendamento", LocalDate.class), rs.getObject("hora_inicio", LocalTime.class),
                rs.getObject("hora_fim", LocalTime.class), rs.getString("status"),
                rs.getString("servicos_solicitados"), rs.getBoolean("reagendamento_em_aberto")),
                escopo.empresaId(), escopo.clienteId(), hoje, hoje, agora);
    }

    @Transactional(readOnly = true)
    public List<PortalAgendamentoHistoricoResposta> listarHistorico(PortalEscopo escopo) {
        return jdbc.query("""
                select a.id, a.numero_agendamento, a.veiculo_id, v.placa, a.data_agendamento,
                       a.hora_inicio, a.hora_fim, a.status, a.servicos_solicitados
                from public.agd_agendamentos a
                join public.veiculos v on v.id=a.veiculo_id and v.empresa_id=a.empresa_id
                                      and v.cliente_id=a.cliente_id
                where a.empresa_id=? and a.cliente_id=?
                  and a.status in ('CONCLUIDO','NAO_COMPARECEU')
                order by a.data_agendamento desc, a.hora_inicio desc, a.id desc limit 100
                """, (rs, row) -> new PortalAgendamentoHistoricoResposta(
                Long.toString(rs.getLong("id")), rs.getString("numero_agendamento"),
                Long.toString(rs.getLong("veiculo_id")), rs.getString("placa"),
                rs.getObject("data_agendamento", LocalDate.class), rs.getObject("hora_inicio", LocalTime.class),
                rs.getObject("hora_fim", LocalTime.class), rs.getString("status"),
                rs.getString("servicos_solicitados")), escopo.empresaId(), escopo.clienteId());
    }

    @Transactional(readOnly = true)
    public List<PortalReagendamentoResposta> listarPortal(PortalEscopo escopo) {
        return jdbc.query(CONSULTA_PORTAL + " where r.empresa_id=? and r.cliente_id=? and r.conta_portal_id=? "
                        + "and r.vinculo_portal_id=? and r.estado_portal <> 'LEGADO' "
                        + "order by r.solicitada_em desc, r.id desc limit 100",
                (rs, row) -> mapearPortal(rs), escopo.empresaId(), escopo.clienteId(), escopo.contaId(), escopo.vinculoId());
    }

    @Transactional
    public PortalReagendamentoResposta solicitar(PortalEscopo escopo, PortalPrincipal principal,
            long agendamentoOriginalId, PortalSolicitarReagendamentoRequest request) {
        validarHorarioFuturo(request.dataPreferida(), request.horaPreferida());
        travarAgenda(escopo.empresaId());
        AgendamentoOriginal original = jdbc.query("""
                select a.id, a.veiculo_id, a.data_agendamento, a.hora_inicio, a.hora_fim,
                       a.status, a.versao
                from public.agd_agendamentos a
                join public.veiculos v on v.id=a.veiculo_id and v.empresa_id=a.empresa_id
                                      and v.cliente_id=a.cliente_id
                where a.id=? and a.empresa_id=? and a.cliente_id=?
                  and a.status in ('AGENDADO','CONFIRMADO')
                  and (a.data_agendamento>? or (a.data_agendamento=? and a.hora_inicio>?))
                for update of a
                """, (rs, row) -> new AgendamentoOriginal(rs.getLong("id"), rs.getLong("veiculo_id"),
                rs.getObject("data_agendamento", LocalDate.class), rs.getObject("hora_inicio", LocalTime.class),
                rs.getObject("hora_fim", LocalTime.class), rs.getString("status"), rs.getInt("versao")),
                agendamentoOriginalId, escopo.empresaId(), escopo.clienteId(), LocalDate.now(ZONA_NEGOCIO),
                LocalDate.now(ZONA_NEGOCIO), LocalTime.now(ZONA_NEGOCIO)).stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Agendamento não encontrado."));
        if (request.dataPreferida().equals(original.dataOriginal())
                && request.horaPreferida().equals(original.horaInicioOriginal())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Escolha um horário diferente do agendamento atual.");
        }

        Boolean cancelamentoAberto = jdbc.queryForObject("""
                select exists(select 1 from public.agd_cancelamentos_portal
                    where agendamento_id=? and empresa_id=? and status='SOLICITADO')
                """, Boolean.class, agendamentoOriginalId, escopo.empresaId());
        if (Boolean.TRUE.equals(cancelamentoAberto)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Existe um pedido de cancelamento em análise para este compromisso.");
        }

        Boolean aberta = jdbc.queryForObject("""
                select exists(select 1 from public.agd_reagendamentos
                    where agendamento_original_id=? and empresa_id=?
                      and estado_portal in ('SOLICITADO','CONTRAPROPOSTO'))
                """, Boolean.class, agendamentoOriginalId, escopo.empresaId());
        if (Boolean.TRUE.equals(aberta)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Já existe uma solicitação de reagendamento em análise para este horário.");
        }

        String motivo = request.motivo().trim();
        String observacoes = request.observacoes() == null || request.observacoes().isBlank()
                ? null : request.observacoes().trim();
        Long id = jdbc.queryForObject("""
                insert into public.agd_reagendamentos
                    (agendamento_original_id, empresa_id, cliente_id, veiculo_id, conta_portal_id, vinculo_portal_id,
                     data_original, hora_original, data_preferida, hora_preferida, motivo_reagendamento,
                     descricao_motivo, solicitado_por, aprovado_cliente, observacoes, estado_portal, solicitada_em)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SOLICITACAO_CLIENTE', ?, 'CLIENTE', false, ?,
                        'SOLICITADO', ?)
                returning id
                """, Long.class, original.id(), escopo.empresaId(), escopo.clienteId(),
                original.veiculoId(), principal.contaId(), escopo.vinculoId(), original.dataOriginal(),
                original.horaInicioOriginal(), request.dataPreferida(), request.horaPreferida(), motivo, observacoes,
                OffsetDateTime.now(ZONA_NEGOCIO));
        return obterPortal(escopo, id);
    }

    @Transactional
    public PortalReagendamentoResposta aceitar(PortalEscopo escopo, long id,
            PortalAceitarReagendamentoRequest request) {
        ReagendamentoPedido pedido = bloquearPortal(escopo, id);
        if (!"CONTRAPROPOSTO".equals(pedido.estado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não há contraproposta atual para aceitar.");
        }
        if (request.versaoProposta() != pedido.versao()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A contraproposta foi atualizada. Atualize a lista antes de aceitar.");
        }
        if (pedido.expiraEm() == null || !pedido.expiraEm().isAfter(OffsetDateTime.now(ZONA_NEGOCIO))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A contraproposta expirou ou precisa ser reenviada pela oficina.");
        }
        substituirAgendamento(pedido, pedido.dataProposta(), pedido.horaProposta(), pedido.horaFimProposta());
        return obterPortal(escopo, pedido.id());
    }

    @Transactional(readOnly = true)
    public List<PortalReagendamentoOficinaResposta> listarOficina() {
        long empresaId = TenantAccess.requireCurrent();
        return jdbc.query(CONSULTA_OFICINA + " where r.empresa_id=? and r.estado_portal in ('SOLICITADO','CONTRAPROPOSTO') "
                        + "order by r.solicitada_em, r.id limit 100",
                (rs, row) -> mapearOficina(rs), empresaId);
    }

    @Transactional
    public PortalReagendamentoOficinaResposta confirmar(long id, PortalConfirmarReagendamentoRequest request) {
        long empresaId = TenantAccess.requireCurrent();
        ReagendamentoPedido pedido = bloquearOficina(empresaId, id);
        if (!"SOLICITADO".equals(pedido.estado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta solicitação já foi tratada.");
        }
        substituirAgendamento(pedido, pedido.dataPreferida(), pedido.horaPreferida(), request.horaFim());
        return obterOficina(empresaId, pedido.id());
    }

    @Transactional
    public PortalReagendamentoOficinaResposta recusar(long id) {
        long empresaId = TenantAccess.requireCurrent();
        ReagendamentoPedido pedido = bloquearOficina(empresaId, id);
        if (!"SOLICITADO".equals(pedido.estado()) && !"CONTRAPROPOSTO".equals(pedido.estado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta solicitação já foi tratada.");
        }
        jdbc.update("""
                update public.agd_reagendamentos
                set estado_portal='RECUSADO', data_atualizacao=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and estado_portal in ('SOLICITADO','CONTRAPROPOSTO')
                """, id, empresaId);
        return obterOficina(empresaId, id);
    }

    @Transactional
    public PortalReagendamentoOficinaResposta contrapropor(long id,
            PortalContraproporReagendamentoRequest request) {
        long empresaId = TenantAccess.requireCurrent();
        ReagendamentoPedido pedido = bloquearOficina(empresaId, id);
        if (!"SOLICITADO".equals(pedido.estado()) && !"CONTRAPROPOSTO".equals(pedido.estado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta solicitação não aceita contraproposta.");
        }
        validarHorarioFuturo(request.dataAgendamento(), request.horaInicio());
        validarIntervalo(request.horaInicio(), request.horaFim());
        validarHorarioDiferenteDoOriginal(pedido, request.dataAgendamento(), request.horaInicio());
        if (!request.expiraEm().atZone(ZONA_NEGOCIO).toOffsetDateTime().isAfter(OffsetDateTime.now(ZONA_NEGOCIO))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Informe um prazo futuro para o aceite da contraproposta.");
        }
        int updated = jdbc.update("""
                update public.agd_reagendamentos
                set data_novo=?, hora_novo=?, hora_fim_novo=?, contraproposta_expira_em=?,
                    estado_portal='CONTRAPROPOSTO', data_atualizacao=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and estado_portal in ('SOLICITADO','CONTRAPROPOSTO') and versao=?
                """, request.dataAgendamento(), request.horaInicio(), request.horaFim(),
                request.expiraEm().atZone(ZONA_NEGOCIO).toOffsetDateTime(), id, empresaId, pedido.versao());
        if (updated != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "A solicitação foi atualizada.");
        return obterOficina(empresaId, id);
    }

    private void substituirAgendamento(
            ReagendamentoPedido pedido, LocalDate data, LocalTime inicio, LocalTime fim) {
        validarHorarioFuturo(data, inicio);
        validarIntervalo(inicio, fim);
        validarHorarioDiferenteDoOriginal(pedido, data, inicio);
        if (!("AGENDADO".equals(pedido.statusOriginal()) || "CONFIRMADO".equals(pedido.statusOriginal()))
                || !pedido.dataOriginal().equals(pedido.dataAtualOriginal())
                || !pedido.horaOriginal().equals(pedido.horaAtualOriginal())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O agendamento original foi alterado. Atualize os pedidos antes de continuar.");
        }

        int liberado = jdbc.update("""
                update public.agd_agendamentos set status='REAGENDADO', data_atualizacao=current_timestamp,
                    versao=versao+1
                where id=? and empresa_id=? and cliente_id=? and status in ('AGENDADO','CONFIRMADO')
                  and versao=? and data_agendamento=? and hora_inicio=?
                """, pedido.agendamentoOriginalId(), pedido.empresaId(), pedido.clienteId(),
                pedido.versaoOriginal(), pedido.dataOriginal(), pedido.horaOriginal());
        if (liberado != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "O agendamento original foi atualizado.");

        associarTenant(pedido.empresaId());
        var novo = agendamentoService.criar(new AgendamentoRequest(
                pedido.empresaId(), null, pedido.clienteId(), pedido.veiculoId(), pedido.tipoAgendamentoId(),
                data, inicio, fim, Math.toIntExact(Duration.between(inicio, fim).toMinutes()),
                pedido.servicos(), pedido.problemaRelatado(), pedido.observacoesCliente(), null,
                null, null, null, StatusAgendamento.AGENDADO, true, null, null, null, CanalAgendamento.APP));

        int atualizado = jdbc.update("""
                update public.agd_reagendamentos
                set estado_portal='AGENDADO', agendamento_novo_id=?, data_novo=?, hora_novo=?, hora_fim_novo=?,
                    contraproposta_expira_em=null, aprovado_cliente=true, data_aprovacao=?,
                    data_atualizacao=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and cliente_id=? and versao=?
                """, novo.id(), data, inicio, fim, LocalDateTime.now(ZONA_NEGOCIO),
                pedido.id(), pedido.empresaId(), pedido.clienteId(), pedido.versao());
        if (atualizado != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "A solicitação foi atualizada.");
    }

    private ReagendamentoPedido bloquearPortal(PortalEscopo escopo, long id) {
        travarAgenda(escopo.empresaId());
        return jdbc.query(BLOQUEIO + " and r.cliente_id=? and r.conta_portal_id=? and r.vinculo_portal_id=? for update of r, a",
                (rs, row) -> mapearPedido(rs), id, escopo.empresaId(), escopo.clienteId(),
                escopo.contaId(), escopo.vinculoId()).stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitação de reagendamento não encontrada."));
    }

    private ReagendamentoPedido bloquearOficina(long empresaId, long id) {
        travarAgenda(empresaId);
        return jdbc.query(BLOQUEIO + " for update of r, a", (rs, row) -> mapearPedido(rs), id, empresaId)
                .stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitação de reagendamento não encontrada."));
    }

    private ReagendamentoPedido mapearPedido(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new ReagendamentoPedido(rs.getLong("id"), rs.getLong("agendamento_original_id"),
                rs.getLong("empresa_id"), rs.getLong("cliente_id"), rs.getLong("veiculo_id"),
                rs.getLong("conta_portal_id"), rs.getLong("vinculo_portal_id"), rs.getString("estado_portal"),
                rs.getInt("versao"), rs.getObject("data_original", LocalDate.class),
                rs.getObject("hora_original", LocalTime.class), rs.getObject("data_preferida", LocalDate.class),
                rs.getObject("hora_preferida", LocalTime.class), rs.getObject("data_novo", LocalDate.class),
                rs.getObject("hora_novo", LocalTime.class), rs.getObject("hora_fim_novo", LocalTime.class),
                rs.getObject("contraproposta_expira_em", OffsetDateTime.class), rs.getString("status_original"),
                rs.getObject("data_atual_original", LocalDate.class), rs.getObject("hora_atual_original", LocalTime.class),
                rs.getObject("hora_fim_atual_original", LocalTime.class), rs.getInt("versao_original"),
                (Long) rs.getObject("tipo_agendamento_id"), rs.getString("servicos_solicitados"),
                rs.getString("problema_relatado"), rs.getString("observacoes_cliente"));
    }

    private PortalReagendamentoResposta obterPortal(PortalEscopo escopo, long id) {
        return jdbc.query(CONSULTA_PORTAL + " where r.id=? and r.empresa_id=? and r.cliente_id=? "
                        + "and r.conta_portal_id=? and r.vinculo_portal_id=?",
                (rs, row) -> mapearPortal(rs), id, escopo.empresaId(), escopo.clienteId(),
                escopo.contaId(), escopo.vinculoId()).stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitação de reagendamento não encontrada."));
    }

    private PortalReagendamentoOficinaResposta obterOficina(long empresaId, long id) {
        return jdbc.query(CONSULTA_OFICINA + " where r.id=? and r.empresa_id=?",
                (rs, row) -> mapearOficina(rs), id, empresaId).stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitação de reagendamento não encontrada."));
    }

    private PortalReagendamentoResposta mapearPortal(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new PortalReagendamentoResposta(Long.toString(rs.getLong("id")),
                Long.toString(rs.getLong("agendamento_original_id")), Long.toString(rs.getLong("veiculo_id")),
                rs.getString("estado_portal"), rs.getObject("data_original", LocalDate.class),
                rs.getObject("hora_original", LocalTime.class), rs.getObject("hora_fim_original", LocalTime.class),
                rs.getObject("data_preferida", LocalDate.class), rs.getObject("hora_preferida", LocalTime.class),
                rs.getString("descricao_motivo"), rs.getString("observacoes"),
                rs.getObject("data_novo", LocalDate.class), rs.getObject("hora_novo", LocalTime.class),
                rs.getObject("hora_fim_novo", LocalTime.class), rs.getObject("contraproposta_expira_em", OffsetDateTime.class),
                rs.getObject("agendamento_novo_id") == null ? null : Long.toString(rs.getLong("agendamento_novo_id")),
                rs.getObject("solicitada_em", OffsetDateTime.class), rs.getInt("versao"));
    }

    private PortalReagendamentoOficinaResposta mapearOficina(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new PortalReagendamentoOficinaResposta(rs.getLong("id"), rs.getLong("cliente_id"),
                rs.getString("nome_cliente"), rs.getLong("veiculo_id"), rs.getString("placa"),
                rs.getString("servicos_solicitados"), rs.getString("estado_portal"),
                rs.getObject("data_original", LocalDate.class), rs.getObject("hora_original", LocalTime.class),
                rs.getObject("hora_fim_original", LocalTime.class), rs.getObject("data_preferida", LocalDate.class),
                rs.getObject("hora_preferida", LocalTime.class), rs.getString("descricao_motivo"),
                rs.getString("observacoes"), rs.getObject("data_novo", LocalDate.class),
                rs.getObject("hora_novo", LocalTime.class), rs.getObject("hora_fim_novo", LocalTime.class),
                rs.getObject("contraproposta_expira_em", OffsetDateTime.class),
                rs.getObject("agendamento_novo_id") == null ? null : rs.getLong("agendamento_novo_id"),
                rs.getInt("versao"));
    }

    private void validarHorarioFuturo(LocalDate data, LocalTime inicio) {
        if (!LocalDateTime.of(data, inicio).isAfter(LocalDateTime.now(ZONA_NEGOCIO))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Escolha uma data e hora futuras para o reagendamento.");
        }
    }

    private void validarIntervalo(LocalTime inicio, LocalTime fim) {
        if (fim == null || !fim.isAfter(inicio) || Duration.between(inicio, fim).toMinutes() < 1) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "O horário final deve ser posterior ao inicial por pelo menos um minuto.");
        }
    }

    private void validarHorarioDiferenteDoOriginal(ReagendamentoPedido pedido, LocalDate data, LocalTime inicio) {
        if (pedido.dataOriginal().equals(data) && pedido.horaOriginal().equals(inicio)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "O novo horário deve ser diferente do agendamento atual.");
        }
    }

    private void travarAgenda(long empresaId) {
        jdbc.queryForObject("select id from public.empresa where id=? for update", Long.class, empresaId);
    }

    private void associarTenant(long empresaId) {
        Long anterior = TenantContext.getCurrentTenant();
        if (anterior != null && anterior != empresaId) {
            throw new IllegalStateException("O contexto atual não corresponde à oficina do reagendamento.");
        }
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            throw new IllegalStateException("O reagendamento exige uma transação ativa.");
        }
        TenantContext.setCurrentTenant(empresaId);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (anterior == null) TenantContext.clear();
                else TenantContext.setCurrentTenant(anterior);
            }
        });
    }

    private record AgendamentoOriginal(long id, long veiculoId, LocalDate dataOriginal,
            LocalTime horaInicioOriginal, LocalTime horaFimOriginal, String status, int versao) {}

    private record ReagendamentoPedido(long id, long agendamentoOriginalId, long empresaId, long clienteId,
            long veiculoId, long contaId, long vinculoId, String estado, int versao,
            LocalDate dataOriginal, LocalTime horaOriginal, LocalDate dataPreferida, LocalTime horaPreferida,
            LocalDate dataProposta, LocalTime horaProposta, LocalTime horaFimProposta, OffsetDateTime expiraEm,
            String statusOriginal, LocalDate dataAtualOriginal, LocalTime horaAtualOriginal,
            LocalTime horaFimOriginal, int versaoOriginal, Long tipoAgendamentoId,
            String servicos, String problemaRelatado, String observacoesCliente) {}
}
