package com.neritech.saas.relatorios.controller;

import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Relatório sobre o catálogo fiscal nacional de NCM, que não é segregado por empresa. */
@RestController
@RequestMapping("/v1/relatorios/ncm")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_ncm_relatorio_ncms')")
public class RelatorioNcmController {
    private final NamedParameterJdbcTemplate jdbc;
    private final JasperRelatorioService jasper;

    public RelatorioNcmController(NamedParameterJdbcTemplate jdbc, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.jasper = jasper;
    }

    @GetMapping
    public Resultado consultar(@RequestParam(required = false) String codigo,
                               @RequestParam(required = false) String descricao) {
        return gerar(codigo, descricao);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam(required = false) String codigo,
                                      @RequestParam(required = false) String descricao) {
        Resultado resultado = gerar(codigo, descricao);
        byte[] pdf = jasper.gerarRelatorioPdf("ncm_relatorio", Map.of("TOTAL", resultado.linhas().size()),
                resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=relatorio-ncm.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    @GetMapping(value = "/csv", produces = "text/csv;charset=UTF-8")
    public ResponseEntity<byte[]> csv(@RequestParam(required = false) String codigo,
                                      @RequestParam(required = false) String descricao) {
        StringBuilder csv = new StringBuilder("\ufeffCódigo NCM;Descrição;Alíquota IPI nacional;Situação\r\n");
        gerar(codigo, descricao).linhas().forEach(l -> csv.append(q(l.codigo())).append(';').append(q(l.descricao()))
                .append(';').append(l.aliquotaIpi() == null ? "" : l.aliquotaIpi()).append(';')
                .append(l.ativo() ? "Ativo" : "Inativo").append("\r\n"));
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=relatorio-ncm.csv")
                .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .body(csv.toString().getBytes(StandardCharsets.UTF_8));
    }

    private Resultado gerar(String codigo, String descricao) {
        MapSqlParameterSource parametros = new MapSqlParameterSource();
        StringBuilder sql = new StringBuilder("select codigo_ncm, descricao, aliquota_ipi_nacional, coalesce(ativo,true) ativo from ncm_produtos where 1=1");
        if (codigo != null && !codigo.isBlank()) {
            sql.append(" and codigo_ncm ilike :codigo");
            parametros.addValue("codigo", "%" + codigo.trim() + "%");
        }
        if (descricao != null && !descricao.isBlank()) {
            sql.append(" and descricao ilike :descricao");
            parametros.addValue("descricao", "%" + descricao.trim() + "%");
        }
        sql.append(" order by codigo_ncm");
        List<Linha> linhas = jdbc.query(sql.toString(), parametros, (rs, row) -> new Linha(
                rs.getString("codigo_ncm"), rs.getString("descricao"), rs.getBigDecimal("aliquota_ipi_nacional"), rs.getBoolean("ativo")));
        return new Resultado(linhas);
    }

    private static String q(String value) { return "\"" + String.valueOf(value == null ? "" : value).replace("\"", "\"\"") + "\""; }

    public record Resultado(List<Linha> linhas) { }
    public record Linha(String codigo, String descricao, BigDecimal aliquotaIpi, boolean ativo) {
        Map<String, Object> paraMapa() {
            Map<String, Object> mapa = new HashMap<>();
            mapa.put("codigo", codigo); mapa.put("descricao", descricao); mapa.put("aliquotaIpi", aliquotaIpi);
            mapa.put("situacao", ativo ? "Ativo" : "Inativo");
            return mapa;
        }
    }
}
