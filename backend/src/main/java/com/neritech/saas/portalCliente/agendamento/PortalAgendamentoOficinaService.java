package com.neritech.saas.portalCliente.agendamento;

import com.neritech.saas.agendamento.domain.enums.CanalAgendamento;
import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import com.neritech.saas.agendamento.service.AgendamentoService;
import com.neritech.saas.agendamento.dto.AgendamentoRequest;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.portalCliente.notificacao.PortalNotificacoesService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class PortalAgendamentoOficinaService {
    private static final LocalTime MEIO_DIA = LocalTime.NOON;
    private static final String SELECT = """
            select w.id, w.cliente_id,
                   coalesce(nullif(c.nome_completo, ''), nullif(c.nome_fantasia, ''), c.razao_social) as nome_cliente,
                   w.veiculo_id, v.placa,
                   coalesce(nullif(v.marca_informada, ''), marca.nome) as marca,
                   coalesce(nullif(v.modelo_informado, ''), modelo.nome) as modelo,
                   w.data_preferida, w.periodo_preferido, w.servicos_desejados, w.observacoes, w.status,
                   w.agendamento_gerado_id, a.data_agendamento, a.hora_inicio, a.hora_fim, w.data_cadastro,
                   w.data_contraproposta, w.hora_inicio_contraproposta, w.hora_fim_contraproposta,
                   w.contraproposta_expira_em, w.versao
            from public.agd_lista_espera w
            join public.agd_solicitacoes_portal_idempotencia chave
              on chave.lista_espera_id=w.id and chave.empresa_id=w.empresa_id and chave.cliente_id=w.cliente_id
            join public.cliente c on c.id=w.cliente_id and c.empresa_id=w.empresa_id
            join public.veiculos v on v.id=w.veiculo_id and v.empresa_id=w.empresa_id and v.cliente_id=w.cliente_id
            left join public.marcas_veiculos marca on marca.id=v.marca_id
            left join public.modelos_veiculos modelo on modelo.id=v.modelo_id
            left join public.agd_agendamentos a
              on a.id=w.agendamento_gerado_id and a.empresa_id=w.empresa_id
             and a.cliente_id=w.cliente_id and a.veiculo_id=w.veiculo_id
            """;
    private static final String CONSULTA = SELECT + " where w.id=? and w.empresa_id=?";

    private final JdbcTemplate jdbc;
    private final AgendamentoService agendamentoService;
    private final PortalNotificacoesService notificacoes;
    private static final ZoneId ZONA_NEGOCIO = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter FORMATO_DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter FORMATO_HORA = DateTimeFormatter.ofPattern("HH:mm");

    public PortalAgendamentoOficinaService(JdbcTemplate jdbc, AgendamentoService agendamentoService,
                                           PortalNotificacoesService notificacoes) {
        this.jdbc = jdbc;
        this.agendamentoService = agendamentoService;
        this.notificacoes = notificacoes;
    }

    @Transactional(readOnly = true)
    public List<PortalAgendamentoOficinaResposta> listar() {
        long empresaId = TenantAccess.requireCurrent();
        return jdbc.query(SELECT + " where w.empresa_id=? order by w.data_cadastro desc, w.id desc limit 100",
                (rs, row) -> mapear(rs), empresaId);
    }

    @Transactional
    public PortalAgendamentoOficinaResposta confirmar(long solicitacaoId,
            PortalAgendamentoConfirmarOficinaRequest request) {
        long empresaId = TenantAccess.requireCurrent();
        PedidoPendente pedido = bloquearPedido(solicitacaoId, empresaId);
        if (!"AGUARDANDO".equals(pedido.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta solicitação já foi tratada.");
        }
        if (!pedido.dataPreferida().equals(request.dataAgendamento())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Uma data diferente da preferência precisa ser enviada como contraproposta.");
        }
        if (!request.horaFim().isAfter(request.horaInicio())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "O horário final deve ser posterior ao inicial.");
        }
        long duracao = Duration.between(request.horaInicio(), request.horaFim()).toMinutes();
        if (duracao < 1) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "O horário precisa ter pelo menos um minuto.");
        }
        boolean periodoValido = switch (pedido.periodoPreferido()) {
            case "MANHA" -> request.horaInicio().isBefore(MEIO_DIA) && !request.horaFim().isAfter(MEIO_DIA);
            case "TARDE" -> !request.horaInicio().isBefore(MEIO_DIA);
            default -> false;
        };
        if (!periodoValido) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "O horário escolhido não corresponde ao período solicitado.");
        }

        var agendamento = agendamentoService.criar(new AgendamentoRequest(
                empresaId, null, pedido.clienteId(), pedido.veiculoId(), null,
                request.dataAgendamento(), request.horaInicio(), request.horaFim(), Math.toIntExact(duracao),
                pedido.servicoDesejado(), null, pedido.observacoes(), null,
                null, request.mecanicoAlocadoId(), null, StatusAgendamento.AGENDADO,
                false, null, null, null, CanalAgendamento.APP));
        int alteradas = jdbc.update("""
                update public.agd_lista_espera
                set status='AGENDADO', agendamento_gerado_id=?, data_atualizacao=current_timestamp,
                    versao=versao+1
                where id=? and empresa_id=? and cliente_id=? and status='AGUARDANDO'
                """, agendamento.id(), solicitacaoId, empresaId, pedido.clienteId());
        if (alteradas != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta solicitação já foi tratada.");
        notificacoes.registrarEventoOperacional(empresaId, pedido.clienteId(), "AGENDAMENTO",
                "SOLICITACAO_CONFIRMADA:" + solicitacaoId + ":" + (pedido.versao() + 1),
                "Agendamento confirmado", "Agendamento confirmado para " + FORMATO_DATA.format(request.dataAgendamento())
                        + ", das " + FORMATO_HORA.format(request.horaInicio()) + " às "
                        + FORMATO_HORA.format(request.horaFim()) + ".",
                "AGENDAMENTO", Long.toString(agendamento.id()));
        return obter(solicitacaoId, empresaId);
    }

    @Transactional
    public PortalAgendamentoOficinaResposta recusar(long solicitacaoId) {
        long empresaId = TenantAccess.requireCurrent();
        PedidoPendente pedido = bloquearPedido(solicitacaoId, empresaId);
        if (!"AGUARDANDO".equals(pedido.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta solicitação já foi tratada.");
        }
        int alteradas = jdbc.update("""
                update public.agd_lista_espera
                set status='RECUSADO', data_atualizacao=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and cliente_id=? and status='AGUARDANDO'
                """, solicitacaoId, empresaId, pedido.clienteId());
        if (alteradas != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta solicitação já foi tratada.");
        notificacoes.registrarEventoOperacional(empresaId, pedido.clienteId(), "AGENDAMENTO",
                "SOLICITACAO_RECUSADA:" + solicitacaoId + ":" + (pedido.versao() + 1),
                "Solicitação de agendamento atualizada",
                "A oficina não conseguiu confirmar a data solicitada. Entre em contato com a oficina para combinar outra opção.",
                "SOLICITACAO_AGENDAMENTO", Long.toString(solicitacaoId));
        return obter(solicitacaoId, empresaId);
    }

    @Transactional
    public PortalAgendamentoOficinaResposta proporContraproposta(long solicitacaoId,
            PortalAgendamentoProporContrapropostaRequest request) {
        long empresaId = TenantAccess.requireCurrent();
        PedidoPendente pedido = bloquearPedido(solicitacaoId, empresaId);
        if (!"AGUARDANDO".equals(pedido.status()) && !"CONTRAPROPOSTO".equals(pedido.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta solicitação não aceita outra contraproposta.");
        }
        validarHorario(request.dataAgendamento(), request.horaInicio(), request.horaFim(), request.expiraEm());
        OffsetDateTime expiraEm = request.expiraEm().atZone(ZONA_NEGOCIO).toOffsetDateTime();
        int alteradas = jdbc.update("""
                update public.agd_lista_espera
                set status='CONTRAPROPOSTO', data_contraproposta=?, hora_inicio_contraproposta=?,
                    hora_fim_contraproposta=?, contraproposta_expira_em=?,
                    data_atualizacao=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and cliente_id=? and status in ('AGUARDANDO','CONTRAPROPOSTO')
                """, request.dataAgendamento(), request.horaInicio(), request.horaFim(), expiraEm,
                solicitacaoId, empresaId, pedido.clienteId());
        if (alteradas != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A solicitação mudou enquanto era atualizada.");
        }
        notificacoes.registrarEventoOperacional(empresaId, pedido.clienteId(), "AGENDAMENTO",
                "CONTRAPROPOSTA:" + solicitacaoId + ":" + (pedido.versao() + 1),
                "Nova opção para seu agendamento",
                "A oficina sugeriu " + FORMATO_DATA.format(request.dataAgendamento()) + ", das "
                        + FORMATO_HORA.format(request.horaInicio()) + " às "
                        + FORMATO_HORA.format(request.horaFim()) + ". Acesse Agendamentos para responder.",
                "SOLICITACAO_AGENDAMENTO", Long.toString(solicitacaoId));
        return obter(solicitacaoId, empresaId);
    }

    private PedidoPendente bloquearPedido(long id, long empresaId) {
        return jdbc.query(CONSULTA + " for update of w",
                (rs, row) -> new PedidoPendente(rs.getLong("cliente_id"), rs.getLong("veiculo_id"),
                        rs.getObject("data_preferida", java.time.LocalDate.class), rs.getString("periodo_preferido"),
                        rs.getString("servicos_desejados"), rs.getString("observacoes"), rs.getString("status"),
                        rs.getInt("versao")),
                id, empresaId).stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitação do Portal não encontrada."));
    }

    private void validarHorario(LocalDate data, LocalTime inicio, LocalTime fim, LocalDateTime expiraEm) {
        LocalDateTime agora = LocalDateTime.now(ZONA_NEGOCIO);
        if (data.isBefore(agora.toLocalDate()) || !LocalDateTime.of(data, inicio).isAfter(agora)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "A contraproposta precisa indicar um horário futuro.");
        }
        if (!fim.isAfter(inicio)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "O horário final deve ser posterior ao inicial.");
        }
        if (Duration.between(inicio, fim).toMinutes() < 1) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "O horário precisa ter pelo menos um minuto.");
        }
        if (!expiraEm.atZone(ZONA_NEGOCIO).toOffsetDateTime().isAfter(OffsetDateTime.now(ZONA_NEGOCIO))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Informe até quando a contraproposta ficará disponível para aceite.");
        }
    }

    private PortalAgendamentoOficinaResposta obter(long id, long empresaId) {
        return jdbc.query(CONSULTA, (rs, row) -> mapear(rs), id, empresaId).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitação do Portal não encontrada."));
    }

    private PortalAgendamentoOficinaResposta mapear(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new PortalAgendamentoOficinaResposta(rs.getLong("id"), rs.getLong("cliente_id"),
                rs.getString("nome_cliente"), rs.getLong("veiculo_id"), rs.getString("placa"),
                rs.getString("marca"), rs.getString("modelo"), rs.getObject("data_preferida", java.time.LocalDate.class),
                rs.getString("periodo_preferido"), rs.getString("servicos_desejados"), rs.getString("observacoes"),
                rs.getString("status"), (Long) rs.getObject("agendamento_gerado_id"),
                rs.getObject("data_agendamento", java.time.LocalDate.class), rs.getObject("hora_inicio", LocalTime.class),
                rs.getObject("hora_fim", LocalTime.class), rs.getTimestamp("data_cadastro").toLocalDateTime(),
                rs.getObject("data_contraproposta", LocalDate.class),
                rs.getObject("hora_inicio_contraproposta", LocalTime.class),
                rs.getObject("hora_fim_contraproposta", LocalTime.class),
                rs.getObject("contraproposta_expira_em", OffsetDateTime.class), rs.getInt("versao"));
    }

    private record PedidoPendente(long clienteId, long veiculoId, java.time.LocalDate dataPreferida,
                                  String periodoPreferido, String servicoDesejado, String observacoes, String status,
                                  int versao) {}
}
