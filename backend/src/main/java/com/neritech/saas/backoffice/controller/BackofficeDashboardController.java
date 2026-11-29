package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeDashboardResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/backoffice/dashboard")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('dashboard.visualizar')")
@Tag(name = "Backoffice — início")
public class BackofficeDashboardController {
    private final JdbcTemplate banco;

    @GetMapping("/metrics")
    @Operation(summary = "Indicadores reais de cadastro de oficinas")
    public BackofficeDashboardResponse indicadores() {
        return banco.queryForObject("""
                select count(*) as total,
                       count(*) filter (where ativo = true) as habilitadas,
                       count(*) filter (where data_cadastro >= current_date and data_cadastro < current_date + interval '1 day') as hoje,
                       count(*) filter (where date_trunc('month', data_cadastro) = date_trunc('month', current_date)) as mes
                from empresa
                """, (rs, row) -> new BackofficeDashboardResponse(
                rs.getLong("total"), rs.getLong("habilitadas"), rs.getLong("hoje"), rs.getLong("mes"), false));
    }
}
