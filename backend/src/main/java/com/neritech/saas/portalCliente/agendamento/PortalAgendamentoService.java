package com.neritech.saas.portalCliente.agendamento;

import com.neritech.saas.agendamento.domain.enums.PeriodoPreferido;
import com.neritech.saas.portalCliente.auth.PortalEscopo;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Service
public class PortalAgendamentoService {
    private static final ZoneId ZONA_NEGOCIO = ZoneId.of("America/Sao_Paulo");

    private final JdbcTemplate jdbc;

    public PortalAgendamentoService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public List<PortalSolicitacaoAgendamentoResposta> listar(PortalEscopo escopo) {
        return jdbc.query("""
                select id, veiculo_id, data_preferida, periodo_preferido, servicos_desejados,
                       observacoes, status, data_cadastro
                from public.agd_lista_espera
                where empresa_id=? and cliente_id=?
                order by data_cadastro desc, id desc
                """, (rs, row) -> new PortalSolicitacaoAgendamentoResposta(
                Long.toString(rs.getLong("id")), Long.toString(rs.getLong("veiculo_id")),
                rs.getObject("data_preferida", LocalDate.class), rs.getString("periodo_preferido"),
                rs.getString("servicos_desejados"), rs.getString("observacoes"), rs.getString("status"),
                rs.getTimestamp("data_cadastro").toLocalDateTime()), escopo.empresaId(), escopo.clienteId());
    }

    @Transactional
    public PortalSolicitacaoAgendamentoResposta solicitar(
            PortalEscopo escopo, PortalPrincipal principal, PortalSolicitacaoAgendamentoRequest request) {
        if (request.dataPreferida().isBefore(LocalDate.now(ZONA_NEGOCIO))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "A data preferida não pode estar no passado.");
        }
        if (request.periodoPreferido() != PeriodoPreferido.MANHA
                && request.periodoPreferido() != PeriodoPreferido.TARDE) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Escolha manhã ou tarde como período preferido.");
        }

        String servico = request.servicoDesejado().trim();
        if (servico.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Informe o serviço desejado.");
        }
        Boolean veiculoAutorizado = jdbc.queryForObject("""
                select exists (
                    select 1 from public.veiculos
                    where id=? and empresa_id=? and cliente_id=?
                )
                """, Boolean.class, request.veiculoId(), escopo.empresaId(), escopo.clienteId());
        if (!Boolean.TRUE.equals(veiculoAutorizado)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Veículo não encontrado.");
        }

        String observacoes = request.observacoes() == null || request.observacoes().isBlank()
                ? null : request.observacoes().trim();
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

        return jdbc.queryForObject("""
                select id, veiculo_id, data_preferida, periodo_preferido, servicos_desejados,
                       observacoes, status, data_cadastro
                from public.agd_lista_espera where id=? and empresa_id=? and cliente_id=?
                """, (rs, row) -> new PortalSolicitacaoAgendamentoResposta(
                Long.toString(rs.getLong("id")), Long.toString(rs.getLong("veiculo_id")),
                rs.getObject("data_preferida", LocalDate.class), rs.getString("periodo_preferido"),
                rs.getString("servicos_desejados"), rs.getString("observacoes"), rs.getString("status"),
                rs.getTimestamp("data_cadastro").toLocalDateTime()), id, escopo.empresaId(), escopo.clienteId());
    }
}
