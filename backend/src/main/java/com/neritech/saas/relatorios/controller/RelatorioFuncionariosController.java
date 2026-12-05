package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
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
import net.sf.jasperreports.engine.JRParameter;

@RestController
@RequestMapping("/v1/relatorios/funcionarios")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioFuncionariosController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final Set<String> SITUACOES = Set.of("ATIVO", "INATIVO", "AFASTADO", "DEMITIDO", "APOSENTADO");
    private static final Set<String> GENEROS = Set.of("M", "F", "O");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioFuncionariosController(
            NamedParameterJdbcTemplate jdbc,
            EmpresaRepository empresas,
            JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresaId = TenantContext.getCurrentTenant();
        var empresa = empresas.findById(empresaId).orElseThrow();
        String empresaNome = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial() : empresa.getNomeFantasia();
        var parametros = Map.of("empresa", empresaId);

        var areas = jdbc.query("""
                select id, descricao nome
                from departamentos_contabio
                where empresa_id = :empresa and ativo = true
                order by descricao
                """, parametros, (row, number) -> new Opcao(row.getLong("id"), row.getString("nome")));
        var cargos = jdbc.query("""
                select id, nome
                from cargos
                where empresa_id = :empresa and ativo = true
                order by nome
                """, parametros, (row, number) -> new Opcao(row.getLong("id"), row.getString("nome")));
        var estados = jdbc.query("""
                select distinct upper(trim(estado)) nome
                from funcionarios
                where empresa_id = :empresa and nullif(trim(estado), '') is not null
                order by 1
                """, parametros, (row, number) -> row.getString("nome"));

        return new Opcoes(empresaId, empresaNome, areas, cargos, estados);
    }

    @GetMapping("/cidades")
    public List<String> cidades(@RequestParam String estado) {
        long empresaId = TenantContext.getCurrentTenant();
        return jdbc.query("""
                select distinct initcap(trim(cidade)) nome
                from funcionarios
                where empresa_id = :empresa
                  and upper(trim(estado)) = upper(:estado)
                  and nullif(trim(cidade), '') is not null
                order by 1
                """, Map.of("empresa", empresaId, "estado", estado),
                (row, number) -> row.getString("nome"));
    }

    @GetMapping
    public Resultado consultar(
            @RequestParam(required = false) String situacao,
            @RequestParam(required = false) String genero,
            @RequestParam(required = false) Long areaId,
            @RequestParam(required = false) Long cargoId,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) String cidade,
            @RequestParam(required = false) BigDecimal salarioDe,
            @RequestParam(required = false) BigDecimal salarioAte,
            @RequestParam(required = false) LocalDate aniversarioInicio,
            @RequestParam(required = false) LocalDate aniversarioFim,
            @RequestParam(defaultValue = "false") boolean dataEspecifica) {
        return consultarInterno(situacao, genero, areaId, cargoId, estado, cidade, salarioDe, salarioAte,
                aniversarioInicio, aniversarioFim, dataEspecifica);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(
            @RequestParam(required = false) String situacao,
            @RequestParam(required = false) String genero,
            @RequestParam(required = false) Long areaId,
            @RequestParam(required = false) Long cargoId,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) String cidade,
            @RequestParam(required = false) BigDecimal salarioDe,
            @RequestParam(required = false) BigDecimal salarioAte,
            @RequestParam(required = false) LocalDate aniversarioInicio,
            @RequestParam(required = false) LocalDate aniversarioFim,
            @RequestParam(defaultValue = "false") boolean dataEspecifica) {
        var resultado = consultarInterno(situacao, genero, areaId, cargoId, estado, cidade, salarioDe, salarioAte,
                aniversarioInicio, aniversarioFim, dataEspecifica);
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("EMPRESA", resultado.empresa());
        parametros.put("TOTAL", resultado.linhas().size());
        parametros.put(JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
        byte[] pdf = jasper.gerarRelatorioPdf("relatorio_funcionarios", parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=relatorio-funcionarios.pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }

    private Resultado consultarInterno(
            String situacaoInformada,
            String generoInformado,
            Long areaId,
            Long cargoId,
            String estado,
            String cidade,
            BigDecimal salarioDe,
            BigDecimal salarioAte,
            LocalDate aniversarioInicio,
            LocalDate aniversarioFim,
            boolean dataEspecifica) {
        long empresaId = TenantContext.getCurrentTenant();
        String situacao = normalizarOpcao(situacaoInformada, SITUACOES, "Situação");
        String genero = normalizarOpcao(generoInformado, GENEROS, "Gênero");

        if (areaId != null && areaId <= 0 || cargoId != null && cargoId <= 0) {
            throw new IllegalArgumentException("Área ou cargo inválido.");
        }
        if (salarioDe != null && salarioDe.signum() < 0
                || salarioAte != null && salarioAte.signum() < 0
                || salarioDe != null && salarioAte != null && salarioDe.compareTo(salarioAte) > 0) {
            throw new IllegalArgumentException("Informe uma faixa salarial válida.");
        }
        if ((aniversarioInicio == null) != (aniversarioFim == null)
                || aniversarioInicio != null && aniversarioInicio.isAfter(aniversarioFim)) {
            throw new IllegalArgumentException("Informe um intervalo de aniversário válido.");
        }

        var parametros = new MapSqlParameterSource().addValue("empresa", empresaId);
        StringBuilder where = new StringBuilder(" where f.empresa_id = :empresa");
        if (situacao != null) {
            where.append(" and f.status = :situacao");
            parametros.addValue("situacao", situacao);
        }
        if (genero != null) {
            where.append(" and f.sexo = :genero");
            parametros.addValue("genero", genero);
        }
        if (areaId != null) {
            where.append(" and f.departamento_id = :area");
            parametros.addValue("area", areaId);
        }
        if (cargoId != null) {
            where.append(" and f.cargo_id = :cargo");
            parametros.addValue("cargo", cargoId);
        }
        if (estado != null && !estado.isBlank()) {
            where.append(" and upper(trim(f.estado)) = upper(:estado)");
            parametros.addValue("estado", estado.trim());
        }
        if (cidade != null && !cidade.isBlank()) {
            where.append(" and lower(trim(f.cidade)) = lower(:cidade)");
            parametros.addValue("cidade", cidade.trim());
        }
        if (salarioDe != null) {
            where.append(" and f.salario_base >= :salarioDe");
            parametros.addValue("salarioDe", salarioDe);
        }
        if (salarioAte != null) {
            where.append(" and f.salario_base <= :salarioAte");
            parametros.addValue("salarioAte", salarioAte);
        }
        if (aniversarioInicio != null) {
            if (dataEspecifica) {
                where.append(" and f.data_nascimento between :inicio and :fim");
                parametros.addValue("inicio", aniversarioInicio).addValue("fim", aniversarioFim);
            } else {
                int inicio = aniversarioInicio.getMonthValue() * 100 + aniversarioInicio.getDayOfMonth();
                int fim = aniversarioFim.getMonthValue() * 100 + aniversarioFim.getDayOfMonth();
                String diaMes = "(extract(month from f.data_nascimento)::int * 100 + extract(day from f.data_nascimento)::int)";
                where.append(inicio <= fim
                        ? " and " + diaMes + " between :inicioDiaMes and :fimDiaMes"
                        : " and (" + diaMes + " >= :inicioDiaMes or " + diaMes + " <= :fimDiaMes)");
                parametros.addValue("inicioDiaMes", inicio).addValue("fimDiaMes", fim);
            }
        }

        String sql = """
                select f.id, f.nome_completo, f.matricula, f.cpf, f.status, f.sexo,
                       coalesce(area.descricao, '') area, coalesce(c.nome, '') cargo,
                       coalesce(f.estado, '') estado, coalesce(f.cidade, '') cidade,
                       f.salario_base salario, f.data_nascimento, f.data_admissao
                from funcionarios f
                left join cargos c on c.id = f.cargo_id and c.empresa_id = f.empresa_id
                left join departamentos_contabio area on area.id = f.departamento_id and area.empresa_id = f.empresa_id
                """ + where + " order by f.nome_completo";
        List<Linha> linhas = jdbc.query(sql, parametros, (row, number) -> new Linha(
                row.getLong("id"),
                row.getString("nome_completo"),
                row.getString("matricula"),
                row.getString("cpf"),
                row.getString("status"),
                rotuloGenero(row.getString("sexo")),
                row.getString("area"),
                row.getString("cargo"),
                row.getString("estado"),
                row.getString("cidade"),
                row.getBigDecimal("salario"),
                formatarData(row.getDate("data_nascimento")),
                formatarData(row.getDate("data_admissao"))));

        var empresa = empresas.findById(empresaId).orElseThrow();
        String nomeEmpresa = empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial() : empresa.getNomeFantasia();
        return new Resultado(nomeEmpresa, linhas);
    }

    private static String normalizarOpcao(String informada, Set<String> permitidas, String campo) {
        if (informada == null || informada.isBlank()) return null;
        String valor = informada.trim().toUpperCase(Locale.ROOT);
        if (!permitidas.contains(valor)) throw new IllegalArgumentException(campo + " inválida.");
        return valor;
    }

    private static String rotuloGenero(String genero) {
        return switch (genero == null ? "" : genero) {
            case "M" -> "Masculino";
            case "F" -> "Feminino";
            case "O" -> "Outro";
            default -> "";
        };
    }

    private static String formatarData(java.sql.Date data) {
        return data == null ? "" : data.toLocalDate().format(DATA);
    }

    public record Opcao(Long id, String nome) {}
    public record Opcoes(Long empresaId, String empresaNome, List<Opcao> areas, List<Opcao> cargos, List<String> estados) {}
    public record Resultado(String empresa, List<Linha> linhas) {}
    public record Linha(
            Long id,
            String nome,
            String matricula,
            String cpf,
            String situacao,
            String genero,
            String area,
            String cargo,
            String estado,
            String cidade,
            BigDecimal salario,
            String aniversario,
            String admissao) {
        Map<String, Object> paraMapa() {
            Map<String, Object> valores = new HashMap<>();
            valores.put("nome", nome);
            valores.put("matricula", matricula);
            valores.put("cpf", cpf);
            valores.put("situacao", situacao);
            valores.put("genero", genero);
            valores.put("area", area);
            valores.put("cargo", cargo);
            valores.put("estado", estado);
            valores.put("cidade", cidade);
            valores.put("salario", salario);
            valores.put("aniversario", aniversario);
            valores.put("admissao", admissao);
            return valores;
        }
    }
}
