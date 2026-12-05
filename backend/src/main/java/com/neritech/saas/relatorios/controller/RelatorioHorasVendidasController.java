package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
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

@RestController
@RequestMapping("/v1/relatorios/horas-vendidas")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioHorasVendidasController {
    private static final int MAX_GRUPOS = 5000;
    private static final DateTimeFormatter FORMATO_DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<String> SITUACOES = List.of("ABERTOS", "AUTORIZADOS", "FECHADOS", "CANCELADOS");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioHorasVendidasController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresa = TenantContext.getCurrentTenant();
        var funcionarios = jdbc.query("select id,nome_completo nome from funcionarios where empresa_id=:empresa order by nome_completo,id",
                Map.of("empresa", empresa), (rs, i) -> new Opcao(rs.getLong("id"), rs.getString("nome")));
        var areas = jdbc.query("select id,descricao nome from departamentos_contabio where empresa_id=:empresa and ativo=true order by descricao",
                Map.of("empresa", empresa), (rs, i) -> new Opcao(rs.getLong("id"), rs.getString("nome")));
        return new Opcoes(nomeEmpresa(empresa), funcionarios, areas, Arrays.stream(TipoOS.values()).map(Enum::name).toList());
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "AUTORIZACAO") String dataReferencia, @RequestParam List<String> situacoes,
            @RequestParam List<String> tiposOS, @RequestParam(defaultValue = "FUNCIONARIO") String agruparPor,
            @RequestParam String diasUteis, @RequestParam BigDecimal horasTrabalhadas,
            @RequestParam(required = false) Long funcionarioId, @RequestParam(required = false) Long areaId,
            @RequestParam(defaultValue = "false") boolean mostrarModeloVersao) {
        return consultarInterno(dataInicio, dataFim, dataReferencia, situacoes, tiposOS, agruparPor, validarDiasUteis(diasUteis),
                horasTrabalhadas, funcionarioId, areaId, mostrarModeloVersao);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "AUTORIZACAO") String dataReferencia, @RequestParam List<String> situacoes,
            @RequestParam List<String> tiposOS, @RequestParam(defaultValue = "FUNCIONARIO") String agruparPor,
            @RequestParam String diasUteis, @RequestParam BigDecimal horasTrabalhadas,
            @RequestParam(required = false) Long funcionarioId, @RequestParam(required = false) Long areaId,
            @RequestParam(defaultValue = "false") boolean mostrarModeloVersao) {
        Resultado r = consultarInterno(dataInicio, dataFim, dataReferencia, situacoes, tiposOS, agruparPor, validarDiasUteis(diasUteis),
                horasTrabalhadas, funcionarioId, areaId, mostrarModeloVersao);
        Map<String, Object> p = new HashMap<>(); p.put("EMPRESA", r.empresa()); p.put("PERIODO", r.periodo());
        p.put("TOTAL_GRUPOS", r.linhas().size()); p.put("TOTAL_HORAS_VENDIDAS", r.totalHorasVendidas());
        p.put("TOTAL_HORAS_REAIS", r.totalHorasReais()); p.put("DIAS_UTEIS", r.diasUteis());
        p.put("HORAS_TRABALHADAS_INFORMADAS", r.horasTrabalhadasInformadas()); p.put("AGRUPAR_POR", r.agruparPor());
        p.put("MOSTRAR_MODELO_VERSAO", mostrarModeloVersao);
        boolean semDados = r.linhas().isEmpty();
        p.put("SEM_DADOS", semDados);
        p.put("REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        List<Map<String, Object>> dados = r.linhas().stream().map(Linha::paraMapa).toList();
        if (semDados) {
            dados = List.of(Map.of("grupoId", "SEM_DADOS", "grupo", "", "area", "", "funcionario", "",
                    "horasVendidas", BigDecimal.ZERO, "horasReais", BigDecimal.ZERO, "ordens", 0L, "itens", 0L, "modelos", ""));
        }
        byte[] pdf = jasper.gerarRelatorioPdf("horas_vendidas", p, dados);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=horas-vendidas.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    private Resultado consultarInterno(LocalDate inicio, LocalDate fim, String referencia, List<String> situacoes, List<String> tiposOS,
            String agrupamento, int diasUteis, BigDecimal horasTrabalhadas, Long funcionarioId, Long areaId, boolean mostrarModeloVersao) {
        if (inicio == null || fim == null || inicio.isAfter(fim) || fim.isAfter(inicio.plusMonths(12).minusDays(1))) throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        if (horasTrabalhadas == null || horasTrabalhadas.signum() <= 0 || horasTrabalhadas.compareTo(new BigDecimal("24")) > 0) throw new IllegalArgumentException("Informe dias úteis e horas trabalhadas válidos.");
        String data = switch (referencia.toUpperCase()) { case "ENTRADA" -> "os.data_abertura"; case "AUTORIZACAO" -> "os.data_aprovacao_cliente"; case "FECHAMENTO" -> "os.data_fim_execucao"; case "SAIDA" -> "os.data_entrega"; default -> throw new IllegalArgumentException("Data de referência inválida."); };
        String chaveGrupo = switch (agrupamento.toUpperCase()) { case "FUNCIONARIO" -> "coalesce(f.nome_completo,'Não atribuído')"; case "AREA" -> "coalesce(a.descricao,'Sem área')"; default -> throw new IllegalArgumentException("Agrupamento inválido."); };
        String chaveIdentidade = switch (agrupamento.toUpperCase()) { case "FUNCIONARIO" -> "coalesce(i.mecanico_executor_id,0)"; case "AREA" -> "coalesce(s.area_id,0)"; default -> throw new IllegalArgumentException("Agrupamento inválido."); };
        String areaNoGrupo = "AREA".equalsIgnoreCase(agrupamento) ? chaveGrupo : "string_agg(distinct coalesce(a.descricao,'Sem área'),', ' order by coalesce(a.descricao,'Sem área'))";
        String funcionarioNoGrupo = "FUNCIONARIO".equalsIgnoreCase(agrupamento) ? chaveGrupo : "string_agg(distinct coalesce(f.nome_completo,'Não atribuído'),', ' order by coalesce(f.nome_completo,'Não atribuído'))";
        List<String> estados = situacoes == null ? List.of() : situacoes.stream().filter(java.util.Objects::nonNull).map(String::trim).map(String::toUpperCase).distinct().toList();
        if (estados.isEmpty() || !SITUACOES.containsAll(estados)) throw new IllegalArgumentException("Selecione uma situação válida.");
        List<String> tipos = tiposOS == null ? List.of() : tiposOS.stream().filter(java.util.Objects::nonNull).map(String::trim).map(String::toUpperCase).distinct().toList();
        List<String> tiposValidos = Arrays.stream(TipoOS.values()).map(Enum::name).toList();
        if (tipos.isEmpty() || !tiposValidos.containsAll(tipos)) throw new IllegalArgumentException("Selecione tipos de O.S. válidos.");
        if (funcionarioId != null && funcionarioId <= 0) throw new IllegalArgumentException("Selecione um funcionário válido.");
        if (areaId != null && areaId <= 0) throw new IllegalArgumentException("Selecione uma área válida.");
        StringBuilder situacaoSql = new StringBuilder("(");
        for (int i = 0; i < estados.size(); i++) {
            if (i > 0) situacaoSql.append(" or ");
            situacaoSql.append(switch (estados.get(i)) {
                case "ABERTOS" -> "(coalesce(os.aprovado_cliente,false)=false and coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false)";
                case "AUTORIZADOS" -> "coalesce(st.cancela_os,false)=false and coalesce(st.finaliza_os,false)=false and coalesce(os.aprovado_cliente,false)=true";
                case "FECHADOS" -> "coalesce(st.cancela_os,false)=false and coalesce(st.finaliza_os,false)=true";
                case "CANCELADOS" -> "coalesce(st.cancela_os,false)=true";
                default -> "false";
            });
        }
        situacaoSql.append(')');
        long empresa = TenantContext.getCurrentTenant();
        var p = new MapSqlParameterSource().addValue("empresa", empresa).addValue("inicio", inicio).addValue("fim", fim).addValue("tipos", tipos);
        StringBuilder where = new StringBuilder(" where os.empresa_id=:empresa and ").append(data).append("::date between :inicio and :fim and os.tipo_os in (:tipos) and ").append(situacaoSql);
        if (funcionarioId != null) { where.append(" and i.mecanico_executor_id=:funcionario"); p.addValue("funcionario", funcionarioId); }
        if (areaId != null) { where.append(" and s.area_id=:area"); p.addValue("area", areaId); }
        String sql = "select "+chaveIdentidade+"::text grupo_id,"+chaveGrupo+" grupo,"+areaNoGrupo+" area,"+funcionarioNoGrupo+" funcionario,"+
                "sum(coalesce(i.tempo_execucao_previsto,0))/60.0 horas_vendidas,sum(coalesce(i.tempo_execucao_real,0))/60.0 horas_reais,"+
                "count(distinct os.id) ordens,count(i.id) itens,"+
                "string_agg(distinct concat_ws(' ',mv.nome,am.ano_modelo::text),', ' order by concat_ws(' ',mv.nome,am.ano_modelo::text)) modelos " +
                "from itens_os_servicos i join ordens_servico os on os.id=i.ordem_servico_id and os.empresa_id=:empresa and (i.empresa_id is null or i.empresa_id=os.empresa_id) " +
                "left join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id " +
                "left join funcionarios f on f.id=i.mecanico_executor_id and f.empresa_id=os.empresa_id " +
                "left join servicos s on s.id=i.servico_id and s.empresa_id=os.empresa_id " +
                "left join departamentos_contabio a on a.id=s.area_id and a.empresa_id=os.empresa_id " +
                "left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id " +
                "left join modelos_veiculos mv on mv.id=v.modelo_id and mv.empresa_id=v.empresa_id " +
                 "left join anos_modelo am on am.id=v.ano_modelo_id and (am.empresa_id=v.empresa_id or am.empresa_id is null) " + where + " group by "+chaveIdentidade+","+chaveGrupo+" order by grupo,grupo_id limit "+(MAX_GRUPOS + 1);
        List<Linha> linhas = jdbc.query(sql, p, (rs, row) -> new Linha(rs.getString("grupo_id"), rs.getString("grupo"), rs.getString("area"), rs.getString("funcionario"),
                rs.getBigDecimal("horas_vendidas"), rs.getBigDecimal("horas_reais"), rs.getLong("ordens"), rs.getLong("itens"), rs.getString("modelos")));
        if (linhas.size() > MAX_GRUPOS) throw new IllegalArgumentException("O relatório excede 5.000 grupos. Refine o período ou os filtros.");
        BigDecimal totalVendidas = linhas.stream().map(Linha::horasVendidas).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalReais = linhas.stream().map(Linha::horasReais).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Resultado(nomeEmpresa(empresa), inicio.format(FORMATO_DATA)+" a "+fim.format(FORMATO_DATA), agrupamento.toUpperCase(), diasUteis, horasTrabalhadas, linhas, totalVendidas, totalReais);
    }

    private String nomeEmpresa(long id) { var e = empresas.findById(id).orElseThrow(); return e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia(); }
    private int validarDiasUteis(String valor) {
        try {
            BigDecimal dias = new BigDecimal(valor);
            if (dias.stripTrailingZeros().scale() > 0 || dias.compareTo(BigDecimal.ONE) < 0 || dias.compareTo(new BigDecimal("31")) > 0) {
                throw new IllegalArgumentException("Informe dias úteis inteiros entre 1 e 31.");
            }
            return dias.intValueExact();
        } catch (NumberFormatException | ArithmeticException erro) {
            throw new IllegalArgumentException("Informe dias úteis inteiros entre 1 e 31.", erro);
        }
    }
    public record Opcao(Long id, String nome) {}
    public record Opcoes(String empresaNome, List<Opcao> funcionarios, List<Opcao> areas, List<String> tiposOS) {}
    public record Resultado(String empresa, String periodo, String agruparPor, int diasUteis, BigDecimal horasTrabalhadasInformadas, List<Linha> linhas, BigDecimal totalHorasVendidas, BigDecimal totalHorasReais) {}
    public record Linha(String grupoId, String grupo, String area, String funcionario, BigDecimal horasVendidas, BigDecimal horasReais, Long ordens, Long itens, String modelos) {
        Map<String,Object> paraMapa(){ Map<String,Object> m=new HashMap<>();m.put("grupoId",grupoId);m.put("grupo",grupo);m.put("area",area);m.put("funcionario",funcionario);m.put("horasVendidas",horasVendidas);m.put("horasReais",horasReais);m.put("ordens",ordens);m.put("itens",itens);m.put("modelos",modelos);return m; }
    }
}
