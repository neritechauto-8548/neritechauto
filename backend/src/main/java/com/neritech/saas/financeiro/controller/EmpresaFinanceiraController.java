package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.EmpresaFinanceiraResponse;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({"/v1/financeiro", "/api/v1/financeiro"})
@RequiredArgsConstructor
public class EmpresaFinanceiraController {
    private final JdbcTemplate jdbc;
    private final UsuarioService usuarioService;

    @GetMapping("/empresa-ativa")
    public EmpresaFinanceiraResponse empresaAtiva() {
        Long id = usuarioService.getCurrentUser().getEmpresaId();
        return jdbc.queryForObject("select id, coalesce(nullif(nome_fantasia,''), razao_social) nome, cnpj documento from empresa where id=?",
                (rs, row) -> new EmpresaFinanceiraResponse(rs.getLong("id"), rs.getString("nome"), rs.getString("documento")), id);
    }
}
