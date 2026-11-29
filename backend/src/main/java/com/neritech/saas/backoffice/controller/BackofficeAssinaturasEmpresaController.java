package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeAssinaturaDetalhe;
import com.neritech.saas.backoffice.dto.BackofficeFaturaResumo;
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

import java.sql.Timestamp;
import java.util.List;

@RestController
@RequestMapping("/v1/backoffice/empresas/{empresaId}")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('assinaturas.visualizar')")
@Tag(name = "Backoffice — assinaturas e faturas por empresa")
public class BackofficeAssinaturasEmpresaController {
    private final JdbcTemplate banco;

    @GetMapping("/assinatura")
    @Operation(summary = "Consultar assinatura atual e IDs oficiais do Stripe")
    public BackofficeAssinaturaDetalhe assinatura(@PathVariable long empresaId) {
        List<BackofficeAssinaturaDetalhe> itens = banco.query("""
                select a.id, p.nome as plano, a.status, a.stripe_status, a.periodicidade, p.moeda,
                       a.valor_mensal, a.valor_anual, a.desconto_percentual, a.stripe_customer_id,
                       a.stripe_subscription_id, a.stripe_product_id, a.stripe_price_id, a.ultima_fatura_id,
                       a.data_inicio, a.data_fim, a.data_cancelamento, a.trial_ends_at,
                       a.cancelamento_ao_fim_periodo
                from assinaturas_empresas a
                join planos_assinatura p on p.id = a.plano_id
                where a.empresa_id = ?
                order by a.data_fim desc, a.id desc limit 1
                """, (rs, row) -> new BackofficeAssinaturaDetalhe(
                rs.getLong("id"), rs.getString("plano"), rs.getString("status"), rs.getString("stripe_status"),
                rs.getString("periodicidade"), rs.getString("moeda"), rs.getBigDecimal("valor_mensal"),
                rs.getBigDecimal("valor_anual"), rs.getBigDecimal("desconto_percentual"),
                rs.getString("stripe_customer_id"), rs.getString("stripe_subscription_id"),
                rs.getString("stripe_product_id"), rs.getString("stripe_price_id"), rs.getString("ultima_fatura_id"),
                data(rs.getDate("data_inicio")), data(rs.getDate("data_fim")), data(rs.getDate("data_cancelamento")),
                dataHora(rs.getTimestamp("trial_ends_at")), rs.getBoolean("cancelamento_ao_fim_periodo")), empresaId);
        if (itens.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Esta empresa ainda não possui assinatura.");
        return itens.get(0);
    }

    @GetMapping("/faturas")
    @Operation(summary = "Consultar faturas registradas pelo webhook Stripe")
    public BackofficePageResponse<BackofficeFaturaResumo> faturas(
            @PathVariable long empresaId,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho) {
        validarPagina(pagina, tamanho);
        Long total = banco.queryForObject("select count(*) from pagamentos_assinaturas where empresa_id = ?", Long.class, empresaId);
        List<BackofficeFaturaResumo> itens = banco.query("""
                select id, stripe_invoice_id, stripe_subscription_id, status, valor, moeda, url_fatura,
                       periodo_inicio, periodo_fim, pago_em, atualizado_em
                from pagamentos_assinaturas where empresa_id = ?
                order by atualizado_em desc, id desc limit ? offset ?
                """, (rs, row) -> new BackofficeFaturaResumo(
                rs.getLong("id"), rs.getString("stripe_invoice_id"), rs.getString("stripe_subscription_id"),
                rs.getString("status"), rs.getBigDecimal("valor"), rs.getString("moeda"), rs.getString("url_fatura"),
                dataHora(rs.getTimestamp("periodo_inicio")), dataHora(rs.getTimestamp("periodo_fim")),
                dataHora(rs.getTimestamp("pago_em")), dataHora(rs.getTimestamp("atualizado_em"))),
                empresaId, tamanho, (long) pagina * tamanho);
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade,
                (int) Math.ceil(quantidade / (double) tamanho));
    }

    private void validarPagina(int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        }
    }

    private java.time.LocalDate data(java.sql.Date valor) { return valor == null ? null : valor.toLocalDate(); }
    private java.time.LocalDateTime dataHora(Timestamp valor) { return valor == null ? null : valor.toLocalDateTime(); }
}
