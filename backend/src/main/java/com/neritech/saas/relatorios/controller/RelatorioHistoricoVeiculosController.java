package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/relatorios/historico-veiculos")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioHistoricoVeiculosController {

    private static final DateTimeFormatter FORMATO_DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioHistoricoVeiculosController(
            NamedParameterJdbcTemplate jdbc,
            EmpresaRepository empresas,
            JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping
    public Resultado consultar(
            @RequestParam(defaultValue = "false") boolean soAutorizadas,
            @RequestParam(defaultValue = "false") boolean mostrarComissionado,
            @RequestParam(defaultValue = "false") boolean mostrarValores) {
        return consultarInterno(soAutorizadas, mostrarComissionado, mostrarValores);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(
            @RequestParam(defaultValue = "false") boolean soAutorizadas,
            @RequestParam(defaultValue = "false") boolean mostrarComissionado,
            @RequestParam(defaultValue = "false") boolean mostrarValores) {
        Resultado resultado = consultarInterno(soAutorizadas, mostrarComissionado, mostrarValores);
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("EMPRESA", resultado.empresa());
        parametros.put("SO_AUTORIZADAS", soAutorizadas);
        parametros.put("MOSTRAR_COMISSIONADO", mostrarComissionado);
        parametros.put("MOSTRAR_VALORES", mostrarValores);
        parametros.put("TOTAL", resultado.linhas().size());

        byte[] pdf = jasper.gerarRelatorioPdf(
                "historico_veiculos_relatorio",
                parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=historico-veiculos.pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }

    private Resultado consultarInterno(
            boolean somenteAutorizadas,
            boolean mostrarComissionado,
            boolean mostrarValores) {
        long empresaId = TenantContext.getCurrentTenant();
        String sql = """
                select v.id veiculo_id,
                       coalesce(nullif(c.nome_fantasia, ''), nullif(c.razao_social, ''), c.nome_completo, '') cliente,
                       coalesce(v.placa, '') placa,
                       coalesce(ma.nome, v.marca_informada, '') marca,
                       coalesce(mo.nome, v.modelo_informado, '') modelo,
                       os.id os_id,
                       os.numero_os,
                       os.data_abertura::date data_os,
                       coalesce(st.nome, '') status_os,
                       it.item_id,
                       it.tipo,
                       it.descricao,
                       it.quantidade,
                       it.valor_unitario,
                       it.desconto,
                       it.valor_final,
                       it.comissionado
                  from ordens_servico os
                  join veiculos v on v.id = os.veiculo_id and v.empresa_id = os.empresa_id
                  left join cliente c on c.id = os.cliente_id and c.empresa_id = os.empresa_id
                  left join marcas_veiculos ma on ma.id = v.marca_id and ma.empresa_id = v.empresa_id
                  left join modelos_veiculos mo on mo.id = v.modelo_id and mo.empresa_id = v.empresa_id
                  left join status_os st on st.id = os.status_id and st.empresa_id = os.empresa_id
                  left join lateral (
                      select 'SERVICO' tipo,
                             s.id item_id,
                             s.descricao,
                             s.quantidade,
                             case when :mostrarValores then s.valor_unitario end valor_unitario,
                             case when :mostrarValores then s.desconto_valor end desconto,
                             case when :mostrarValores then s.valor_final end valor_final,
                             case when :mostrarComissionado and coalesce(s.comissao_valor, 0) > 0
                                  then f.nome_completo end comissionado
                        from itens_os_servicos s
                        left join funcionarios f on f.id = s.mecanico_executor_id
                                                 and f.empresa_id = os.empresa_id
                       where s.ordem_servico_id = os.id
                         and (s.empresa_id is null or s.empresa_id = os.empresa_id)
                      union all
                      select 'PRODUTO' tipo,
                             p.id item_id,
                             p.descricao,
                             p.quantidade,
                             case when :mostrarValores then p.valor_unitario end valor_unitario,
                             case when :mostrarValores then p.desconto_valor end desconto,
                             case when :mostrarValores then p.valor_final end valor_final,
                             null::varchar comissionado
                        from itens_os_produtos p
                       where p.ordem_servico_id = os.id
                         and (p.empresa_id is null or p.empresa_id = os.empresa_id)
                  ) it on true
                 where os.empresa_id = :empresaId
                   and coalesce(st.cancela_os, false) = false
                   and (coalesce(st.finaliza_os, false) = true or coalesce(os.aprovado_cliente, false) = true)
                   and (:somenteAutorizadas = false or coalesce(os.aprovado_cliente, false) = true)
                 order by cliente, v.placa, os.data_abertura desc, os.numero_os, it.tipo, it.item_id
                """;

        List<Linha> linhas = jdbc.query(
                sql,
                Map.of(
                        "empresaId", empresaId,
                        "somenteAutorizadas", somenteAutorizadas,
                        "mostrarComissionado", mostrarComissionado,
                        "mostrarValores", mostrarValores),
                (rs, rowNum) -> {
                    var data = rs.getDate("data_os");
                    return new Linha(
                            rs.getLong("veiculo_id"),
                            rs.getLong("os_id"),
                            rs.getObject("item_id", Long.class),
                            rs.getString("cliente"),
                            rs.getString("placa"),
                            rs.getString("marca"),
                            rs.getString("modelo"),
                            rs.getString("numero_os"),
                            data == null ? "" : data.toLocalDate().format(FORMATO_DATA),
                            rs.getString("status_os"),
                            rs.getString("tipo"),
                            rs.getString("descricao"),
                            rs.getBigDecimal("quantidade"),
                            rs.getBigDecimal("valor_unitario"),
                            rs.getBigDecimal("desconto"),
                            rs.getBigDecimal("valor_final"),
                            rs.getString("comissionado"));
                });

        var empresa = empresas.findById(empresaId).orElseThrow();
        String nomeEmpresa = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial()
                : empresa.getNomeFantasia();

        return new Resultado(nomeEmpresa, somenteAutorizadas, mostrarComissionado, mostrarValores, linhas);
    }

    public record Resultado(
            String empresa,
            boolean soAutorizadas,
            boolean mostrarComissionado,
            boolean mostrarValores,
            List<Linha> linhas) {}

    public record Linha(
            Long veiculoId,
            Long ordemId,
            Long itemId,
            String cliente,
            String placa,
            String marca,
            String modelo,
            String numeroOS,
            String dataOS,
            String statusOS,
            String tipo,
            String descricao,
            BigDecimal quantidade,
            BigDecimal valorUnitario,
            BigDecimal desconto,
            BigDecimal valorFinal,
            String comissionado) {

        Map<String, Object> paraMapa() {
            Map<String, Object> mapa = new HashMap<>();
            mapa.put("cliente", cliente);
            mapa.put("placa", placa);
            mapa.put("marca", marca);
            mapa.put("modelo", modelo);
            mapa.put("numeroOS", numeroOS);
            mapa.put("dataOS", dataOS);
            mapa.put("statusOS", statusOS);
            mapa.put("tipo", tipo);
            mapa.put("descricao", descricao);
            mapa.put("quantidade", quantidade);
            mapa.put("valorUnitario", valorUnitario);
            mapa.put("desconto", desconto);
            mapa.put("valorFinal", valorFinal);
            mapa.put("comissionado", comissionado);
            return mapa;
        }
    }
}
