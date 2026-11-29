package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeEmpresaResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/v1/backoffice/empresas")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('empresas.visualizar')")
@Tag(name = "Backoffice — empresas")
public class BackofficeEmpresasController {
    private static final String BASE = """
            with ultima_assinatura as (
                select distinct on (a.empresa_id) a.*, p.nome as nome_plano
                from assinaturas_empresas a left join planos_assinatura p on p.id = a.plano_id
                order by a.empresa_id, a.data_fim desc, a.id desc
            ), resumo as (
                select e.id, e.nome_fantasia, e.razao_social, e.cnpj, e.email, e.telefone,
                       e.ativo, e.bloqueio_comercial_admin, e.isencao_cobranca_interna, e.data_cadastro,
                       a.nome_plano, a.status as status_assinatura_original, a.stripe_status,
                       a.data_inicio, a.data_fim, a.trial_ends_at, a.grace_period_ends_at,
                       a.cancelamento_ao_fim_periodo,
                       coalesce(en.cidade, '') as cidade, coalesce(en.estado, '') as estado,
                       coalesce(uso.quantidade, 0) as quantidade_usuarios, uso.ultimo_acesso_em,
                       case
                           when e.bloqueio_comercial_admin = true or a.status = 'SUSPENSO' or a.stripe_status = 'paused' then 'SUSPENSA'
                           when (a.stripe_status = 'trialing' or a.status = 'TESTE')
                               and (a.trial_ends_at is null or a.trial_ends_at > current_timestamp) and a.data_fim >= current_date then 'EM_AVALIACAO'
                           when a.stripe_status in ('past_due', 'unpaid') or a.status in ('ATRASADO', 'NAO_PAGO') then 'INADIMPLENTE'
                           when a.stripe_status = 'incomplete_expired' or a.status = 'INCOMPLETO_EXPIRADO' then 'INCOMPLETO_EXPIRADO'
                           when a.stripe_status = 'canceled' or a.status in ('CANCELADO', 'INATIVO') then 'CANCELADA'
                           when a.cancelamento_ao_fim_periodo = true and a.data_fim >= current_date then 'CANCELAMENTO_AGENDADO'
                           when a.stripe_status = 'active' or a.status = 'ATIVO' then 'ATIVA'
                           when a.status = 'INCOMPLETO' then 'PAGAMENTO_PENDENTE'
                           else 'SEM_ASSINATURA'
                       end as status_assinatura,
                       case when e.bloqueio_comercial_admin = true then false
                            when e.isencao_cobranca_interna = true then true
                            when a.status = 'ATIVO' and (coalesce(a.cancelamento_ao_fim_periodo, false) = false or a.data_fim >= current_date) then true
                            when a.status = 'TESTE' and (a.trial_ends_at is null or a.trial_ends_at > current_timestamp) and a.data_fim >= current_date then true
                            when a.status = 'ATRASADO' and a.grace_period_ends_at > current_timestamp then true
                            else false end as acesso_liberado
                from empresa e
                left join ultima_assinatura a on a.empresa_id = e.id
                left join lateral (
                    select cidade, estado from enderecos_empresa
                    where empresa_id = e.id and ativo = true
                    order by principal desc nulls last, data_cadastro desc, id desc limit 1
                ) en on true
                left join lateral (
                    select count(*) as quantidade, max(ultimo_acesso) as ultimo_acesso_em
                    from usuarios where empresa_id = e.id
                ) uso on true
            )
            """;
    private static final Set<String> SITUACOES = Set.of(
            "TODAS", "ATIVA", "EM_AVALIACAO", "INADIMPLENTE", "SUSPENSA", "CANCELADA",
            "CANCELAMENTO_AGENDADO", "PAGAMENTO_PENDENTE", "INCOMPLETO_EXPIRADO", "SEM_ASSINATURA");

    private final JdbcTemplate banco;

    @GetMapping
    @Operation(summary = "Pesquisar oficinas, assinatura e estado efetivo de acesso")
    public BackofficePageResponse<BackofficeEmpresaResumo> listar(
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(defaultValue = "TODAS") String situacao,
            @RequestParam(defaultValue = "CADASTRO_RECENTE") String ordem,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho) {
        validarPagina(pagina, tamanho);
        String status = situacao.trim().toUpperCase();
        if (!SITUACOES.contains(status)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Situação de empresa inválida.");
        String ordenacao = switch (ordem.trim().toUpperCase()) {
            case "CADASTRO_ANTIGO" -> "data_cadastro asc nulls last, id asc";
            case "NOME_ASC" -> "coalesce(nullif(nome_fantasia, ''), razao_social) asc nulls last, id asc";
            case "NOME_DESC" -> "coalesce(nullif(nome_fantasia, ''), razao_social) desc nulls last, id desc";
            case "ATIVIDADE_RECENTE" -> "ultimo_acesso_em desc nulls last, id desc";
            case "CADASTRO_RECENTE" -> "data_cadastro desc nulls last, id desc";
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ordenação de empresas inválida.");
        };
        String valorBusca = busca == null ? "" : busca.trim();
        if (valorBusca.length() > 120) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A pesquisa deve ter no máximo 120 caracteres.");
        String termo = valorBusca.isEmpty() ? "%%" : "%" + valorBusca.toLowerCase() + "%";
        String filtro = " where (? = '%%' or lower(concat_ws(' ', id, nome_fantasia, razao_social, cnpj, email, telefone, cidade, estado)) like ?) and (? = 'TODAS' or status_assinatura = ?) ";
        Long total = banco.queryForObject(BASE + "select count(*) from resumo" + filtro,
                Long.class, termo, termo, status, status);
        List<BackofficeEmpresaResumo> itens = banco.query(BASE + """
                select id, nome_fantasia, razao_social, cnpj, email, telefone, cidade, estado, nome_plano,
                       ativo, status_assinatura, bloqueio_comercial_admin, acesso_liberado, data_inicio, data_fim, trial_ends_at,
                       quantidade_usuarios, ultimo_acesso_em, data_cadastro
                from resumo
                """ + filtro + " order by " + ordenacao + " limit ? offset ?",
                (rs, row) -> mapear(rs),
                termo, termo, status, status, tamanho, (long) pagina * tamanho);
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade,
                (int) Math.ceil(quantidade / (double) tamanho));
    }

    @GetMapping("/{empresaId}")
    @Operation(summary = "Consultar dados administrativos básicos de uma oficina")
    public BackofficeEmpresaResumo detalhar(@PathVariable long empresaId) {
        List<BackofficeEmpresaResumo> resultado = banco.query(BASE + """
                select id, nome_fantasia, razao_social, cnpj, email, telefone, cidade, estado, nome_plano,
                       ativo, status_assinatura, bloqueio_comercial_admin, acesso_liberado, data_inicio, data_fim, trial_ends_at,
                       quantidade_usuarios, ultimo_acesso_em, data_cadastro
                from resumo where id = ?
                """, (rs, row) -> mapear(rs), empresaId);
        if (resultado.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Empresa não encontrada.");
        return resultado.get(0);
    }

    private BackofficeEmpresaResumo mapear(ResultSet rs) throws SQLException {
        String statusAssinatura = rs.getString("status_assinatura");
        boolean avaliacao = "EM_AVALIACAO".equals(statusAssinatura);
        return new BackofficeEmpresaResumo(
                rs.getLong("id"), rs.getString("nome_fantasia"), rs.getString("razao_social"),
                rs.getString("cnpj"), rs.getString("email"), rs.getString("telefone"),
                rs.getString("cidade"), rs.getString("estado"), rs.getString("nome_plano"),
                rs.getBoolean("ativo") ? "ATIVA" : "INATIVA", statusAssinatura,
                rs.getBoolean("bloqueio_comercial_admin"), rs.getBoolean("acesso_liberado"), avaliacao ? data(rs.getDate("data_inicio")) : null,
                avaliacao ? data(rs.getTimestamp("trial_ends_at")) : null, data(rs.getDate("data_fim")),
                rs.getLong("quantidade_usuarios"), dataHora(rs.getTimestamp("ultimo_acesso_em")),
                dataHora(rs.getTimestamp("data_cadastro")));
    }

    private void validarPagina(int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        }
    }

    private java.time.LocalDate data(Date valor) { return valor == null ? null : valor.toLocalDate(); }
    private java.time.LocalDate data(Timestamp valor) { return valor == null ? null : valor.toLocalDateTime().toLocalDate(); }
    private java.time.LocalDateTime dataHora(Timestamp valor) { return valor == null ? null : valor.toLocalDateTime(); }
}
