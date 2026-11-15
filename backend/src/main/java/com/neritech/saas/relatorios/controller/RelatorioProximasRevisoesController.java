package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Leitura das opções dos filtros para o relatório de próximas revisões. */
@RestController
@RequestMapping("/v1/relatorios/proximas-revisoes")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioProximasRevisoesController {
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;

    public RelatorioProximasRevisoesController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas) {
        this.jdbc = jdbc;
        this.empresas = empresas;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        var clientes = jdbc.query(
                "select id, coalesce(nullif(nome_completo,''), nullif(nome_fantasia,''), razao_social, 'Cliente') nome " +
                        "from cliente where empresa_id=:empresa order by nome limit 1000",
                Map.of("empresa", empresaId), (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var montadoras = jdbc.query(
                "select id, nome from marcas_veiculos where empresa_id=:empresa order by nome",
                Map.of("empresa", empresaId), (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var modelos = jdbc.query(
                "select id, nome from modelos_veiculos where empresa_id=:empresa order by nome",
                Map.of("empresa", empresaId), (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var empresa = empresas.findById(empresaId).orElseThrow();
        String nomeEmpresa = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial() : empresa.getNomeFantasia();
        return new Opcoes(empresaId, nomeEmpresa, clientes, montadoras, modelos);
    }

    public record Opcao(Long id, String nome) {}
    public record Opcoes(Long empresaId, String empresaNome, List<Opcao> clientes,
            List<Opcao> montadoras, List<Opcao> modelos) {}
}
