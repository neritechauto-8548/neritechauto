package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeFinanceiroItem;
import com.neritech.saas.backoffice.dto.BackofficeFinanceiroResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BackofficeFinanceiroService {
    private static final ZoneId FUSO_RELATORIO = ZoneId.of("America/Fortaleza");
    private static final List<String> STATUS_VALIDOS = List.of("PAGO", "PENDENTE", "RECUSADO", "CANCELADO");
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeFinanceiroItem> listar(int pagina, int tamanho, String busca,
            String status, String moeda, LocalDate dataInicio, LocalDate dataFim) {
        validarFiltros(pagina, tamanho, busca, status, moeda, dataInicio, dataFim);
        Filtros filtros = montarFiltros(busca, status, moeda, dataInicio, dataFim);
        String from = " from pagamentos_assinaturas p join empresa e on e.id = p.empresa_id";
        Long total = banco.queryForObject("select count(*)" + from + filtros.where(), Long.class, filtros.argumentos().toArray());
        List<Object> argumentos = new ArrayList<>(filtros.argumentos());
        argumentos.add(tamanho);
        argumentos.add((long) pagina * tamanho);
        List<BackofficeFinanceiroItem> itens = banco.query("""
                select p.id, e.id as empresa_id, coalesce(e.nome_fantasia, e.razao_social, 'Empresa sem nome') as empresa,
                       p.stripe_invoice_id, p.stripe_subscription_id, p.status, p.valor, p.moeda,
                       p.url_fatura, p.pago_em, p.atualizado_em
                """ + from + filtros.where() + " order by p.atualizado_em desc, p.id desc limit ? offset ?",
                (rs, row) -> new BackofficeFinanceiroItem(rs.getLong("id"), rs.getLong("empresa_id"),
                        rs.getString("empresa"), rs.getString("stripe_invoice_id"), rs.getString("stripe_subscription_id"),
                        rs.getString("status"), rs.getBigDecimal("valor"), rs.getString("moeda"), rs.getString("url_fatura"),
                        dataHora(rs.getTimestamp("pago_em")), dataHora(rs.getTimestamp("atualizado_em"))),
                argumentos.toArray());
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade,
                (int) Math.ceil(quantidade / (double) tamanho));
    }

    @Transactional(readOnly = true)
    public BackofficeFinanceiroResumo resumir(String busca, String status, String moeda,
                                              LocalDate dataInicio, LocalDate dataFim) {
        validarFiltros(0, 1, busca, status, moeda, dataInicio, dataFim);
        Filtros filtros = montarFiltros(busca, status, moeda, dataInicio, dataFim);
        String from = " from pagamentos_assinaturas p join empresa e on e.id = p.empresa_id";
        Long total = banco.queryForObject("select count(*)" + from + filtros.where(), Long.class, filtros.argumentos().toArray());
        List<BackofficeFinanceiroResumo.MoedaResumo> moedas = banco.query("""
                select p.moeda,
                       count(*) filter (where p.status = 'PAGO') as pagos,
                       coalesce(sum(p.valor) filter (where p.status = 'PAGO'), 0) as recebido,
                       count(*) filter (where p.status = 'PENDENTE') as pendentes,
                       coalesce(sum(p.valor) filter (where p.status = 'PENDENTE'), 0) as pendente,
                       count(*) filter (where p.status = 'RECUSADO') as recusados,
                       coalesce(sum(p.valor) filter (where p.status = 'RECUSADO'), 0) as recusado
                """ + from + filtros.where() + " group by p.moeda order by p.moeda",
                (rs, row) -> new BackofficeFinanceiroResumo.MoedaResumo(rs.getString("moeda"), rs.getLong("pagos"),
                        rs.getBigDecimal("recebido"), rs.getLong("pendentes"), rs.getBigDecimal("pendente"),
                        rs.getLong("recusados"), rs.getBigDecimal("recusado")), filtros.argumentos().toArray());
        return new BackofficeFinanceiroResumo(total == null ? 0 : total, moedas);
    }

    private void validarFiltros(int pagina, int tamanho, String busca, String status, String moeda,
                                LocalDate inicio, LocalDate fim) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        }
        if (busca != null && busca.trim().length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres.");
        }
        if (status != null && !status.isBlank() && !STATUS_VALIDOS.contains(status.trim().toUpperCase(java.util.Locale.ROOT))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Situação de pagamento inválida.");
        }
        if (moeda != null && !moeda.isBlank() && !moeda.trim().matches("[A-Za-z]{3}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma moeda ISO de três letras.");
        }
        if (inicio != null && fim != null && (inicio.isAfter(fim) || inicio.plusYears(10).isBefore(fim))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um período válido de até 10 anos.");
        }
    }

    private Filtros montarFiltros(String busca, String status, String moeda, LocalDate inicio, LocalDate fim) {
        StringBuilder where = new StringBuilder(" where 1 = 1");
        List<Object> argumentos = new ArrayList<>();
        if (busca != null && !busca.isBlank()) {
            where.append(" and lower(concat_ws(' ', e.nome_fantasia, e.razao_social, p.stripe_invoice_id, p.stripe_subscription_id, e.id)) like ?");
            argumentos.add("%" + busca.trim().toLowerCase(java.util.Locale.ROOT) + "%");
        }
        if (status != null && !status.isBlank()) {
            where.append(" and p.status = ?");
            argumentos.add(status.trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (moeda != null && !moeda.isBlank()) {
            where.append(" and p.moeda = ?");
            argumentos.add(moeda.trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (inicio != null) {
            where.append(" and p.atualizado_em >= ?");
            argumentos.add(Timestamp.from(inicio.atStartOfDay(FUSO_RELATORIO).toInstant()));
        }
        if (fim != null) {
            where.append(" and p.atualizado_em < ?");
            argumentos.add(Timestamp.from(fim.plusDays(1).atStartOfDay(FUSO_RELATORIO).toInstant()));
        }
        return new Filtros(where.toString(), argumentos);
    }

    private LocalDateTime dataHora(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
    private record Filtros(String where, List<Object> argumentos) {}
}
