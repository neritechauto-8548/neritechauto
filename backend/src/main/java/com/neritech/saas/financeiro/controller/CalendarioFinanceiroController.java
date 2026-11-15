package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.EventoCalendarioFinanceiroResponse;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping({"/v1/financeiro/calendario", "/api/v1/financeiro/calendario"})
@RequiredArgsConstructor
public class CalendarioFinanceiroController {
    private final JdbcTemplate jdbc;
    private final UsuarioService usuarioService;

    @GetMapping
    public List<EventoCalendarioFinanceiroResponse> listar(
            @RequestParam(required = false) Long empresaId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(defaultValue = "TODOS") String tipo) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        if (fim.isBefore(inicio) || java.time.temporal.ChronoUnit.DAYS.between(inicio, fim) > 93)
            throw new IllegalArgumentException("O calendário aceita intervalos de até 94 dias.");
        String pagar = "SELECT c.id, 'PAGAR' tipo, c.descricao, COALESCE(NULLIF(f.nome_fantasia,''), f.razao_social, fun.nome_completo, '') favorecido, c.data_vencimento, c.status, COALESCE(c.valor_pendente, c.valor_nominal) valor FROM fin_contas_pagar c LEFT JOIN fornecedores f ON f.id=c.fornecedor_id AND f.empresa_id=c.empresa_id LEFT JOIN funcionarios fun ON fun.id=c.funcionario_id AND fun.empresa_id=c.empresa_id WHERE c.empresa_id=? AND c.data_vencimento BETWEEN ? AND ? AND c.status <> 'CANCELADO'";
        String receber = "SELECT c.id, 'RECEBER' tipo, c.descricao, COALESCE(NULLIF(s.nome_fantasia,''), s.razao_social, NULLIF(cli.nome_fantasia,''), cli.nome_completo, '') favorecido, c.data_vencimento, c.status, COALESCE(c.valor_pendente, c.valor_nominal) valor FROM fin_contas_receber c LEFT JOIN seguradoras s ON s.id=c.seguradora_id AND s.empresa_id=c.empresa_id LEFT JOIN cliente cli ON cli.id=c.cliente_id AND cli.empresa_id=c.empresa_id WHERE c.empresa_id=? AND c.data_vencimento BETWEEN ? AND ? AND c.status <> 'CANCELADO'";
        String sql = switch (tipo.toUpperCase()) {
            case "PAGAR" -> pagar;
            case "RECEBER" -> receber;
            default -> pagar + " UNION ALL " + receber;
        };
        Object[] args = "TODOS".equalsIgnoreCase(tipo) ? new Object[]{empresa, inicio, fim, empresa, inicio, fim} : new Object[]{empresa, inicio, fim};
        return jdbc.query(sql + " ORDER BY data_vencimento, id", (rs, row) -> new EventoCalendarioFinanceiroResponse(
                rs.getLong("id"), rs.getString("tipo"), rs.getString("descricao"), rs.getString("favorecido"),
                rs.getDate("data_vencimento").toLocalDate(), rs.getString("status"), rs.getBigDecimal("valor")), args);
    }
}
