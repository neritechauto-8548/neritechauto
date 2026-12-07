package com.neritech.saas.portalCliente.agendamento;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.agendamento.domain.enums.PeriodoPreferido;
import com.neritech.saas.agendamento.domain.enums.CanalAgendamento;
import com.neritech.saas.agendamento.domain.enums.StatusAgendamento;
import com.neritech.saas.agendamento.dto.AgendamentoRequest;
import com.neritech.saas.agendamento.service.AgendamentoService;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.portalCliente.auth.PortalEscopo;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class PortalAgendamentoService {
    private static final ZoneId ZONA_NEGOCIO = ZoneId.of("America/Sao_Paulo");

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final AgendamentoService agendamentoService;

    public PortalAgendamentoService(JdbcTemplate jdbc, ObjectMapper objectMapper, AgendamentoService agendamentoService) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
        this.agendamentoService = agendamentoService;
    }

    @Transactional(readOnly = true)
    public List<PortalSolicitacaoAgendamentoResposta> listar(PortalEscopo escopo) {
        return jdbc.query("""
                select w.id, w.veiculo_id, w.data_preferida, w.periodo_preferido, w.servicos_desejados,
                       w.observacoes,
                       case when a.status in ('CONCLUIDO','NAO_COMPARECEU') then a.status else w.status end as status,
                       w.data_cadastro,
                       a.data_agendamento, a.hora_inicio, a.hora_fim,
                       w.data_contraproposta, w.hora_inicio_contraproposta, w.hora_fim_contraproposta,
                       w.contraproposta_expira_em, w.versao
                from public.agd_lista_espera w
                left join public.agd_agendamentos a on a.id=w.agendamento_gerado_id
                    and a.empresa_id=w.empresa_id and a.cliente_id=w.cliente_id and a.veiculo_id=w.veiculo_id
                where w.empresa_id=? and w.cliente_id=?
                order by w.data_cadastro desc, w.id desc
                """, (rs, row) -> new PortalSolicitacaoAgendamentoResposta(
                Long.toString(rs.getLong("id")), Long.toString(rs.getLong("veiculo_id")),
                rs.getObject("data_preferida", LocalDate.class), rs.getString("periodo_preferido"),
                rs.getString("servicos_desejados"), rs.getString("observacoes"), rs.getString("status"),
                rs.getTimestamp("data_cadastro").toLocalDateTime(), false,
                rs.getObject("data_agendamento", LocalDate.class), rs.getObject("hora_inicio", java.time.LocalTime.class),
                rs.getObject("hora_fim", java.time.LocalTime.class),
                rs.getObject("data_contraproposta", LocalDate.class),
                rs.getObject("hora_inicio_contraproposta", LocalTime.class),
                rs.getObject("hora_fim_contraproposta", LocalTime.class),
                rs.getObject("contraproposta_expira_em", OffsetDateTime.class), rs.getInt("versao")),
                escopo.empresaId(), escopo.clienteId());
    }

    @Transactional
    public PortalSolicitacaoAgendamentoResposta solicitar(
            PortalEscopo escopo, PortalPrincipal principal, String chaveIdempotencia,
            PortalSolicitacaoAgendamentoRequest request) {
        UUID chave;
        try {
            chave = UUID.fromString(chaveIdempotencia);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma chave de idempotência válida.");
        }

        String servico = request.servicoDesejado().trim();
        String observacoes = request.observacoes() == null || request.observacoes().isBlank()
                ? null : request.observacoes().trim();
        String payloadHash = hashPayload(new PayloadCanonico(request.veiculoId(), servico,
                request.dataPreferida(), request.periodoPreferido().name(), observacoes));

        String chaveLock = "portal-agendamento:%d:%d:%d:%d:%s".formatted(
                escopo.empresaId(), escopo.clienteId(), principal.contaId(), escopo.vinculoId(), chave);
        jdbc.query("select pg_advisory_xact_lock(hashtextextended(?, 0))",
                (org.springframework.jdbc.core.ResultSetExtractor<Void>) rs -> {
                    if (!rs.next()) throw new IllegalStateException("Não foi possível reservar a chave de solicitação.");
                    return null;
                }, chaveLock);

        List<IdempotenciaPersistida> existentes = jdbc.query("""
                select payload_sha256, lista_espera_id
                from public.agd_solicitacoes_portal_idempotencia
                where empresa_id=? and cliente_id=? and conta_portal_id=? and vinculo_id=? and chave_idempotencia=?
                """, (rs, row) -> new IdempotenciaPersistida(rs.getString("payload_sha256"),
                rs.getLong("lista_espera_id")), escopo.empresaId(), escopo.clienteId(), principal.contaId(),
                escopo.vinculoId(), chave);
        if (!existentes.isEmpty()) {
            IdempotenciaPersistida existente = existentes.getFirst();
            if (!existente.payloadHash().equals(payloadHash)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Esta chave de solicitação já foi usada com dados diferentes.");
            }
            validarVeiculo(escopo, request.veiculoId());
            return obterResposta(escopo, existente.listaEsperaId(), true);
        }

        if (request.dataPreferida().isBefore(LocalDate.now(ZONA_NEGOCIO))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "A data preferida não pode estar no passado.");
        }
        if (request.periodoPreferido() != PeriodoPreferido.MANHA
                && request.periodoPreferido() != PeriodoPreferido.TARDE) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Escolha manhã ou tarde como período preferido.");
        }

        if (servico.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Informe o serviço desejado.");
        }
        validarVeiculo(escopo, request.veiculoId());
        Long id = jdbc.queryForObject("""
                insert into public.agd_lista_espera
                    (empresa_id, cliente_id, veiculo_id, data_preferida, periodo_preferido,
                     servicos_desejados, urgencia, observacoes, notificar_disponibilidade,
                     telefone_contato, email_contato, raio_disponibilidade_km,
                     flexibilidade_data_dias, status)
                values (?, ?, ?, ?, ?, ?, 'MEDIA', ?, true, '', ?, 0, 0, 'AGUARDANDO')
                returning id
                """, Long.class, escopo.empresaId(), escopo.clienteId(), request.veiculoId(),
                request.dataPreferida(), request.periodoPreferido().name(), servico, observacoes,
                principal.email());

        jdbc.update("""
                insert into public.agd_solicitacoes_portal_idempotencia
                    (empresa_id, cliente_id, conta_portal_id, vinculo_id, chave_idempotencia,
                     payload_sha256, lista_espera_id)
                values (?, ?, ?, ?, ?, ?, ?)
                """, escopo.empresaId(), escopo.clienteId(), principal.contaId(), escopo.vinculoId(),
                chave, payloadHash, id);

        return obterResposta(escopo, id, false);
    }

    @Transactional
    public PortalSolicitacaoAgendamentoResposta aceitarContraproposta(PortalEscopo escopo, long solicitacaoId,
            PortalAgendamentoAceitarContrapropostaRequest request) {
        List<Contraproposta> propostas = jdbc.query("""
                select w.cliente_id, w.veiculo_id, w.servicos_desejados, w.observacoes, w.status, w.versao,
                       w.data_contraproposta, w.hora_inicio_contraproposta, w.hora_fim_contraproposta,
                       w.contraproposta_expira_em
                from public.agd_lista_espera w
                where w.id=? and w.empresa_id=? and w.cliente_id=?
                for update
                """, (rs, row) -> new Contraproposta(rs.getLong("cliente_id"), rs.getLong("veiculo_id"),
                rs.getString("servicos_desejados"), rs.getString("observacoes"), rs.getString("status"),
                rs.getInt("versao"), rs.getObject("data_contraproposta", LocalDate.class),
                rs.getObject("hora_inicio_contraproposta", LocalTime.class),
                rs.getObject("hora_fim_contraproposta", LocalTime.class),
                rs.getObject("contraproposta_expira_em", OffsetDateTime.class)),
                solicitacaoId, escopo.empresaId(), escopo.clienteId());
        Contraproposta proposta = propostas.stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitação de agendamento não encontrada."));
        if (!"CONTRAPROPOSTO".equals(proposta.status()) || proposta.data() == null
                || proposta.horaInicio() == null || proposta.horaFim() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não há uma contraproposta atual para aceitar.");
        }
        if (request.versaoProposta() != proposta.versao()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A contraproposta foi atualizada. Atualize os pedidos antes de responder.");
        }
        if (proposta.expiraEm() == null || !proposta.expiraEm().isAfter(OffsetDateTime.now(ZONA_NEGOCIO))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A contraproposta expirou ou precisa ser reenviada com prazo de aceite.");
        }
        validarHorarioContraproposto(proposta.data(), proposta.horaInicio(), proposta.horaFim());
        associarTenantAteFimDaTransacao(escopo.empresaId());
        var agendamento = agendamentoService.criar(new AgendamentoRequest(
                escopo.empresaId(), null, proposta.clienteId(), proposta.veiculoId(), null,
                proposta.data(), proposta.horaInicio(), proposta.horaFim(),
                Math.toIntExact(java.time.Duration.between(proposta.horaInicio(), proposta.horaFim()).toMinutes()),
                proposta.servicoDesejado(), null, proposta.observacoes(), null, null, null, null,
                StatusAgendamento.AGENDADO, true, null, null, null, CanalAgendamento.APP));
        int alteradas = jdbc.update("""
                update public.agd_lista_espera
                set status='AGENDADO', agendamento_gerado_id=?, data_atualizacao=current_timestamp, versao=versao+1
                where id=? and empresa_id=? and cliente_id=? and status='CONTRAPROPOSTO' and versao=?
                """, agendamento.id(), solicitacaoId, escopo.empresaId(), escopo.clienteId(), proposta.versao());
        if (alteradas != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A contraproposta mudou antes de ser aceita.");
        }
        return obterResposta(escopo, solicitacaoId, false);
    }

    private void validarHorarioContraproposto(LocalDate data, LocalTime inicio, LocalTime fim) {
        if (!fim.isAfter(inicio) || java.time.Duration.between(inicio, fim).toMinutes() < 1) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "O horário precisa ter pelo menos um minuto e o fim deve ser posterior ao início.");
        }
        if (!LocalDateTime.of(data, inicio).isAfter(LocalDateTime.now(ZONA_NEGOCIO))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Este horário proposto já passou. Peça à oficina uma nova opção.");
        }
    }

    private void associarTenantAteFimDaTransacao(long empresaId) {
        Long tenantAnterior = TenantContext.getCurrentTenant();
        if (tenantAnterior != null && tenantAnterior != empresaId) {
            throw new IllegalStateException("O contexto atual não corresponde à oficina da contraproposta.");
        }
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            throw new IllegalStateException("O aceite da contraproposta exige uma transação ativa.");
        }
        TenantContext.setCurrentTenant(empresaId);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (tenantAnterior == null) TenantContext.clear();
                else TenantContext.setCurrentTenant(tenantAnterior);
            }
        });
    }

    private void validarVeiculo(PortalEscopo escopo, long veiculoId) {
        Boolean veiculoAutorizado = jdbc.queryForObject("""
                select exists (
                    select 1 from public.veiculos
                    where id=? and empresa_id=? and cliente_id=?
                )
                """, Boolean.class, veiculoId, escopo.empresaId(), escopo.clienteId());
        if (!Boolean.TRUE.equals(veiculoAutorizado)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Veículo não encontrado.");
        }
    }

    private PortalSolicitacaoAgendamentoResposta obterResposta(PortalEscopo escopo, long id, boolean repetida) {
        return jdbc.queryForObject("""
                select w.id, w.veiculo_id, w.data_preferida, w.periodo_preferido, w.servicos_desejados,
                       w.observacoes,
                       case when a.status in ('CONCLUIDO','NAO_COMPARECEU') then a.status else w.status end as status,
                       w.data_cadastro,
                       a.data_agendamento, a.hora_inicio, a.hora_fim,
                       w.data_contraproposta, w.hora_inicio_contraproposta, w.hora_fim_contraproposta,
                       w.contraproposta_expira_em, w.versao
                from public.agd_lista_espera w
                left join public.agd_agendamentos a on a.id=w.agendamento_gerado_id
                    and a.empresa_id=w.empresa_id and a.cliente_id=w.cliente_id and a.veiculo_id=w.veiculo_id
                where w.id=? and w.empresa_id=? and w.cliente_id=?
                """, (rs, row) -> new PortalSolicitacaoAgendamentoResposta(
                Long.toString(rs.getLong("id")), Long.toString(rs.getLong("veiculo_id")),
                rs.getObject("data_preferida", LocalDate.class), rs.getString("periodo_preferido"),
                rs.getString("servicos_desejados"), rs.getString("observacoes"), rs.getString("status"),
                rs.getTimestamp("data_cadastro").toLocalDateTime(), repetida,
                rs.getObject("data_agendamento", LocalDate.class), rs.getObject("hora_inicio", LocalTime.class),
                rs.getObject("hora_fim", LocalTime.class),
                rs.getObject("data_contraproposta", LocalDate.class),
                rs.getObject("hora_inicio_contraproposta", LocalTime.class),
                rs.getObject("hora_fim_contraproposta", LocalTime.class),
                rs.getObject("contraproposta_expira_em", OffsetDateTime.class), rs.getInt("versao")),
                id, escopo.empresaId(), escopo.clienteId());
    }

    private String hashPayload(PayloadCanonico payload) {
        try {
            byte[] json = objectMapper.writeValueAsBytes(payload);
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json));
        } catch (JsonProcessingException | NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Não foi possível validar a chave da solicitação.", ex);
        }
    }

    private record PayloadCanonico(long veiculoId, String servicoDesejado, LocalDate dataPreferida,
                                   String periodoPreferido, String observacoes) {}

    private record IdempotenciaPersistida(String payloadHash, long listaEsperaId) {}
    private record Contraproposta(long clienteId, long veiculoId, String servicoDesejado, String observacoes,
                                  String status, int versao, LocalDate data, LocalTime horaInicio,
                                  LocalTime horaFim, OffsetDateTime expiraEm) {}
}
