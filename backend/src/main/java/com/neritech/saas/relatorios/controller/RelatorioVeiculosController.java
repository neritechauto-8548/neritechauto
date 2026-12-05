package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.time.LocalDate;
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
import org.springframework.web.bind.annotation.RestController;

/** Relação completa de veículos pertencentes à empresa autenticada. */
@RestController
@RequestMapping("/v1/relatorios/veiculos")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioVeiculosController {

    private static final DateTimeFormatter DATA_EMISSAO = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioVeiculosController(
            NamedParameterJdbcTemplate jdbc,
            EmpresaRepository empresas,
            JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping
    public Resultado consultar() {
        return consultarInterno();
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf() {
        Resultado resultado = consultarInterno();
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("NOME_EMPRESA", resultado.empresa());
        parametros.put("TITULO", "Veículos");
        parametros.put("EMISSAO", LocalDate.now().format(DATA_EMISSAO));
        parametros.put("TOTAL", resultado.linhas().size());

        byte[] arquivo = jasper.gerarRelatorioPdf(
                "relatorio_veiculos",
                parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=relatorio-veiculos.pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(arquivo);
    }

    private Resultado consultarInterno() {
        long empresaId = TenantContext.getCurrentTenant();
        String sql = """
                select v.id,
                       coalesce(v.placa, '') as placa,
                       coalesce(marca.nome, '') as marca,
                       coalesce(modelo.nome, '') as modelo,
                       coalesce(am.ano_fabricacao, v.ano_fabricacao_informado) as ano_fabricacao,
                       coalesce(am.ano_modelo, v.ano_modelo_informado) as ano_modelo,
                       coalesce(v.cor_externa, '') as cor,
                       coalesce(v.renavam, '') as renavam,
                       coalesce(v.chassi, '') as chassi,
                       coalesce(v.status, '') as situacao,
                       coalesce(c.nome_fantasia, c.razao_social, c.nome_completo, '') as cliente,
                       coalesce(v.quilometragem_atual, 0) as quilometragem
                  from veiculos v
                  left join cliente c
                    on c.id = v.cliente_id
                   and c.empresa_id = v.empresa_id
                  left join marcas_veiculos marca
                    on marca.id = v.marca_id
                   and (marca.empresa_id = v.empresa_id or marca.empresa_id is null)
                  left join modelos_veiculos modelo
                    on modelo.id = v.modelo_id
                   and modelo.marca_id = v.marca_id
                   and modelo.empresa_id = v.empresa_id
                  left join anos_modelo am
                    on am.id = v.ano_modelo_id
                   and am.modelo_id = v.modelo_id
                   and (am.empresa_id = v.empresa_id or am.empresa_id is null)
                 where v.empresa_id = :empresa
                 order by marca.nome, modelo.nome,
                          coalesce(am.ano_modelo, v.ano_modelo_informado), v.placa
                """;

        List<Linha> linhas = jdbc.query(sql, Map.of("empresa", empresaId), (rs, row) -> new Linha(
                rs.getLong("id"),
                rs.getString("placa"),
                rs.getString("marca"),
                rs.getString("modelo"),
                rs.getObject("ano_fabricacao", Integer.class),
                rs.getObject("ano_modelo", Integer.class),
                rs.getString("cor"),
                rs.getString("renavam"),
                rs.getString("chassi"),
                rs.getString("situacao"),
                rs.getString("cliente"),
                rs.getInt("quilometragem")));

        var empresa = empresas.findById(empresaId).orElseThrow();
        String nomeEmpresa = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial()
                : empresa.getNomeFantasia();
        return new Resultado(nomeEmpresa, linhas);
    }

    public record Resultado(String empresa, List<Linha> linhas) {}

    public record Linha(
            Long id,
            String placa,
            String marca,
            String modelo,
            Integer anoFabricacao,
            Integer anoModelo,
            String cor,
            String renavam,
            String chassi,
            String situacao,
            String cliente,
            int quilometragem) {

        Map<String, Object> paraMapa() {
            Map<String, Object> dados = new HashMap<>();
            dados.put("placa", placa);
            dados.put("marca", marca);
            dados.put("modelo", modelo);
            dados.put("anoFabricacao", anoFabricacao);
            dados.put("anoModelo", anoModelo);
            dados.put("cor", cor);
            dados.put("renavam", renavam);
            dados.put("chassi", chassi);
            dados.put("situacao", situacao);
            dados.put("cliente", cliente);
            dados.put("quilometragem", quilometragem);
            return dados;
        }
    }
}
