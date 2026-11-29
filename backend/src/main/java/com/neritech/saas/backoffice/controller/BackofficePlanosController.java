package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficePlanoResumo;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/backoffice/planos")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('assinaturas.visualizar')")
@Tag(name = "Backoffice — planos e preços")
public class BackofficePlanosController {
    private final JdbcTemplate banco;

    @GetMapping
    @Operation(summary = "Consultar os planos, limites, preços e IDs de preço Stripe cadastrados")
    public List<BackofficePlanoResumo> listar() {
        return banco.query("""
                select p.id, p.codigo, p.nome, p.descricao, coalesce(p.ativo, false) ativo,
                       p.preco_mensal, p.preco_anual, p.moeda, p.stripe_preco_mensal_id,
                       p.stripe_preco_anual_id, p.limite_unidades, p.max_usuarios, p.max_clientes,
                       p.max_veiculos, p.max_os_mes, p.storage_gb,
                       count(distinct a.empresa_id) filter (where a.status = 'ATIVO' or a.stripe_status = 'active') oficinas_ativas
                from planos_assinatura p left join assinaturas_empresas a on a.plano_id = p.id
                group by p.id, p.codigo, p.nome, p.descricao, p.ativo, p.preco_mensal, p.preco_anual,
                         p.moeda, p.stripe_preco_mensal_id, p.stripe_preco_anual_id, p.limite_unidades,
                         p.max_usuarios, p.max_clientes, p.max_veiculos, p.max_os_mes, p.storage_gb
                order by p.nivel, p.nome, p.id
                """, (rs, row) -> new BackofficePlanoResumo(rs.getLong("id"), rs.getString("codigo"),
                rs.getString("nome"), rs.getString("descricao"), rs.getBoolean("ativo"),
                rs.getBigDecimal("preco_mensal"), rs.getBigDecimal("preco_anual"), rs.getString("moeda"),
                rs.getString("stripe_preco_mensal_id"), rs.getString("stripe_preco_anual_id"),
                (Integer) rs.getObject("limite_unidades"), (Integer) rs.getObject("max_usuarios"),
                (Integer) rs.getObject("max_clientes"), (Integer) rs.getObject("max_veiculos"),
                (Integer) rs.getObject("max_os_mes"), (Integer) rs.getObject("storage_gb"),
                rs.getLong("oficinas_ativas")));
    }
}
