package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/relatorios/kits")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioKitsController {
    private final NamedParameterJdbcTemplate jdbc;
    private final JasperRelatorioService jasper;

    public RelatorioKitsController(NamedParameterJdbcTemplate jdbc, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.jasper = jasper;
    }

    @GetMapping
    public Resultado consultar() {
        long empresa = TenantContext.getCurrentTenant();
        String sql = """
            select k.id as kit_id, k.descricao as kit, k.acrescimo_percentual as acrescimo_kit,
                   coalesce(i.tipo_item, '') as tipo_item,
                   coalesce(p.codigo_interno, s.codigo, '') as codigo_item,
                   coalesce(p.nome, s.nome, case when i.id is null then '' else 'Item não disponível' end) as descricao_item,
                   coalesce(i.quantidade, 0) as quantidade,
                   coalesce(i.acrescimo_percentual, 0) as acrescimo_item
              from kits_produtos_servicos k
              left join itens_kits_produtos_servicos i on i.kit_id = k.id
              left join produtos p on p.id = i.produto_id and p.empresa_id = k.empresa_id
              left join servicos s on s.id = i.servico_id and s.empresa_id = k.empresa_id
             where k.empresa_id = :empresa
             order by lower(k.descricao), k.id,
                      case i.tipo_item when 'PECA' then 0 when 'SERVICO' then 1 else 2 end,
                      lower(coalesce(p.nome, s.nome, '')), i.id
            """;
        List<Linha> linhas = jdbc.query(sql, new MapSqlParameterSource("empresa", empresa), (r, n) ->
            new Linha(r.getLong("kit_id"), r.getString("kit"), r.getBigDecimal("acrescimo_kit"),
                "PECA".equals(r.getString("tipo_item")) ? "Peça" : "SERVICO".equals(r.getString("tipo_item")) ? "Serviço" : "",
                r.getString("codigo_item"), r.getString("descricao_item"), r.getBigDecimal("quantidade"),
                r.getBigDecimal("acrescimo_item")));
        return new Resultado(linhas);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf() {
        Resultado resultado = consultar();
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("TOTAL_KITS", resultado.linhas().stream().map(Linha::kitId).distinct().count());
        parametros.put("TOTAL_ITENS", resultado.linhas().stream().filter(l -> !l.tipoItem().isBlank()).count());
        byte[] arquivo = jasper.gerarRelatorioPdf("kits_relatorio", parametros,
            resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=kits.pdf")
            .contentType(MediaType.APPLICATION_PDF).body(arquivo);
    }

    public record Resultado(List<Linha> linhas) {}
    public record Linha(Long kitId, String kit, BigDecimal acrescimoKit, String tipoItem, String codigoItem,
                        String descricaoItem, BigDecimal quantidade, BigDecimal acrescimoItem) {
        Map<String, Object> paraMapa() {
            Map<String, Object> linha = new HashMap<>();
            linha.put("kitId", kitId);
            linha.put("kit", kit);
            linha.put("acrescimoKit", acrescimoKit);
            linha.put("tipoItem", tipoItem);
            linha.put("codigoItem", codigoItem);
            linha.put("descricaoItem", descricaoItem);
            linha.put("quantidade", quantidade);
            linha.put("acrescimoItem", acrescimoItem);
            return linha;
        }
    }
}
