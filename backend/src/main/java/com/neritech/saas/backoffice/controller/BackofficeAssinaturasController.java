package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeAssinaturaResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Date;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@RestController
@RequestMapping("/v1/backoffice/assinaturas")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('assinaturas.visualizar')")
@Tag(name = "Backoffice — assinaturas")
public class BackofficeAssinaturasController {
    private static final Set<String> SITUACOES = Set.of("TODAS", "ATIVA", "EM_AVALIACAO", "INADIMPLENTE", "SUSPENSA", "CANCELADA", "CANCELAMENTO_AGENDADO", "PAGAMENTO_PENDENTE", "INCOMPLETO_EXPIRADO");
    private static final String RESUMO = """
            with ultima as (
                select distinct on (a.empresa_id) a.id, a.empresa_id, a.plano_id, a.status, a.stripe_status,
                       a.periodicidade, a.valor_mensal, a.moeda, a.data_fim, a.cancelamento_ao_fim_periodo,
                       a.stripe_subscription_id, a.trial_ends_at, a.grace_period_ends_at
                from assinaturas_empresas a order by a.empresa_id, a.data_fim desc, a.id desc
            ), resumo as (
                select u.id, e.id empresa_id, coalesce(nullif(e.nome_fantasia, ''), e.razao_social, 'Empresa sem nome') empresa,
                       e.cnpj documento, e.email, p.nome plano, u.status status_interno, u.stripe_status,
                       u.periodicidade, u.moeda, u.valor_mensal, u.data_fim, u.stripe_subscription_id,
                       coalesce(u.cancelamento_ao_fim_periodo, false) cancelamento_agendado,
                       case
                           when e.bloqueio_comercial_admin = true or u.status = 'SUSPENSO' or u.stripe_status = 'paused' then 'SUSPENSA'
                           when (u.stripe_status = 'trialing' or u.status = 'TESTE') and (u.trial_ends_at is null or u.trial_ends_at > current_timestamp) and u.data_fim >= current_date then 'EM_AVALIACAO'
                           when u.stripe_status in ('past_due', 'unpaid') or u.status in ('ATRASADO', 'NAO_PAGO') then 'INADIMPLENTE'
                           when u.stripe_status = 'incomplete_expired' or u.status = 'INCOMPLETO_EXPIRADO' then 'INCOMPLETO_EXPIRADO'
                           when u.stripe_status = 'canceled' or u.status in ('CANCELADO', 'INATIVO') then 'CANCELADA'
                           when u.cancelamento_ao_fim_periodo = true and u.data_fim >= current_date then 'CANCELAMENTO_AGENDADO'
                           when u.stripe_status = 'active' or u.status = 'ATIVO' then 'ATIVA'
                           when u.status = 'INCOMPLETO' then 'PAGAMENTO_PENDENTE'
                           else 'PAGAMENTO_PENDENTE'
                       end situacao
                from ultima u join empresa e on e.id = u.empresa_id join planos_assinatura p on p.id = u.plano_id
            )
            """;
    private final JdbcTemplate banco;

    @GetMapping
    @Operation(summary = "Pesquisar assinaturas atuais com estado interno, Stripe e paginação")
    public BackofficePageResponse<BackofficeAssinaturaResumo> listar(
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(defaultValue = "TODAS") String situacao,
            @RequestParam(defaultValue = "RECENTES") String ordem,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho) {
        validarPagina(pagina, tamanho);
        String estado = situacao == null || situacao.isBlank() ? "TODAS" : situacao.trim().toUpperCase(Locale.ROOT);
        if (!SITUACOES.contains(estado)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Situação de assinatura inválida.");
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres.");
        String ordenacao = switch (ordem == null ? "" : ordem.trim().toUpperCase(Locale.ROOT)) {
            case "NOME" -> "empresa asc, id asc";
            case "VALOR" -> "valor_mensal desc nulls last, empresa asc";
            default -> "data_fim desc nulls last, id desc";
        };
        StringBuilder where = new StringBuilder(" where (? = 'TODAS' or situacao = ?)");
        List<Object> args = new ArrayList<>(List.of(estado, estado));
        if (!termo.isEmpty()) {
            where.append(" and lower(concat_ws(' ', empresa, documento, email, plano, stripe_subscription_id)) like ?");
            args.add("%" + termo.toLowerCase(Locale.ROOT) + "%");
        }
        Long total = banco.queryForObject(RESUMO + " select count(*) from resumo" + where, Long.class, args.toArray());
        List<Object> argsPagina = new ArrayList<>(args);
        argsPagina.add(tamanho);
        argsPagina.add((long) pagina * tamanho);
        List<BackofficeAssinaturaResumo> itens = banco.query(RESUMO + """
                select id, empresa_id, empresa, documento, email, plano, status_interno, stripe_status, situacao,
                       periodicidade, moeda, valor_mensal, data_fim, stripe_subscription_id, cancelamento_agendado
                from resumo
                """ + where + " order by " + ordenacao + " limit ? offset ?", (rs, row) -> {
            Date data = rs.getDate("data_fim");
            return new BackofficeAssinaturaResumo(rs.getLong("id"), rs.getLong("empresa_id"), rs.getString("empresa"),
                    rs.getString("documento"), rs.getString("email"), rs.getString("plano"), rs.getString("status_interno"),
                    rs.getString("stripe_status"), rs.getString("situacao"), rs.getString("periodicidade"),
                    rs.getString("moeda"), rs.getBigDecimal("valor_mensal"), data == null ? null : data.toLocalDate(),
                    rs.getString("stripe_subscription_id"), rs.getBoolean("cancelamento_agendado"));
        }, argsPagina.toArray());
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade, (int) Math.ceil(quantidade / (double) tamanho));
    }

    private void validarPagina(int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
    }
}
