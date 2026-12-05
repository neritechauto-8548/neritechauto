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
@RequestMapping("/v1/relatorios/custo-hora")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioCustoHoraController {
    private static final DateTimeFormatter FORMATO = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<String> SITUACOES = List.of("ABERTOS", "AUTORIZADOS", "FECHADOS", "CANCELADOS");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioCustoHoraController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresa = TenantContext.getCurrentTenant();
        var funcionarios = jdbc.query("select id,nome_completo nome from funcionarios where empresa_id=:e order by nome_completo", Map.of("e", empresa), (r, i) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var subareas = jdbc.query("select id,descricao nome from subareas_oficina where empresa_id=:e and ativo=true order by descricao", Map.of("e", empresa), (r, i) -> new Opcao(r.getLong("id"), r.getString("nome")));
        return new Opcoes(nomeEmpresa(empresa), funcionarios, subareas);
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "AUTORIZACAO") String dataReferencia, @RequestParam BigDecimal custoPorFuncionario,
            @RequestParam List<String> situacoes, @RequestParam List<String> tiposOS,
            @RequestParam(required = false) List<Long> funcionarioIds, @RequestParam(required = false) List<Long> subareaIds) {
        return consultarInterno(dataInicio, dataFim, dataReferencia, custoPorFuncionario, situacoes, tiposOS, funcionarioIds, subareaIds);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim,
            @RequestParam(defaultValue = "AUTORIZACAO") String dataReferencia, @RequestParam BigDecimal custoPorFuncionario,
            @RequestParam List<String> situacoes, @RequestParam List<String> tiposOS,
            @RequestParam(required = false) List<Long> funcionarioIds, @RequestParam(required = false) List<Long> subareaIds) {
        Resultado r = consultarInterno(dataInicio, dataFim, dataReferencia, custoPorFuncionario, situacoes, tiposOS, funcionarioIds, subareaIds);
        Map<String, Object> p = new HashMap<>(); p.put("EMPRESA", r.empresa()); p.put("PERIODO", r.periodo());
        p.put("CUSTO_INFORMADO", r.custoPorFuncionario()); p.put("TOTAL_REGISTROS", r.linhas().size());
        p.put("REPORT_LOCALE", Locale.forLanguageTag("pt-BR"));
        boolean semDados = r.linhas().isEmpty();
        p.put("SEM_DADOS", semDados);
        List<Map<String, Object>> dados = r.linhas().stream().map(Linha::paraMapa).toList();
        if (semDados) {
            dados = List.of(Map.of("funcionario", "", "area", "", "horasReais", BigDecimal.ZERO,
                    "horasPrevistas", BigDecimal.ZERO, "ordens", 0L, "itens", 0L));
        }
        byte[] pdf = jasper.gerarRelatorioPdf("custo_hora", p, dados);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=custo-hora.pdf").contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    private Resultado consultarInterno(LocalDate inicio, LocalDate fim, String referencia, BigDecimal custo, List<String> situacoes,
            List<String> tiposOS, List<Long> funcionarios, List<Long> subareas) {
        if (inicio == null || fim == null || inicio.isAfter(fim) || fim.isAfter(inicio.plusMonths(12).minusDays(1))) throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        if (custo == null || custo.signum() < 0) throw new IllegalArgumentException("Informe um custo por funcionário válido.");
        if (subareas != null && !subareas.isEmpty()) throw new IllegalArgumentException("O vínculo de subáreas aos serviços não existe no modelo atual; o filtro aguarda definição de negócio.");
        String data = switch (referencia.toUpperCase()) { case "ENTRADA" -> "os.data_abertura"; case "AUTORIZACAO" -> "os.data_aprovacao_cliente"; case "FECHAMENTO" -> "os.data_fim_execucao"; case "SAIDA" -> "os.data_entrega"; default -> throw new IllegalArgumentException("Data de referência inválida."); };
        List<String> estados = situacoes.stream().map(String::toUpperCase).distinct().toList();
        if (estados.isEmpty() || !SITUACOES.containsAll(estados)) throw new IllegalArgumentException("Selecione situações válidas.");
        List<String> tiposValidos = Arrays.stream(TipoOS.values()).map(Enum::name).toList();
        List<String> tipos = tiposOS == null || tiposOS.isEmpty() ? tiposValidos : tiposOS.stream().map(String::toUpperCase).distinct().toList();
        if (!tiposValidos.containsAll(tipos)) throw new IllegalArgumentException("Selecione tipos de O.S. válidos.");
        StringBuilder condicao = new StringBuilder("(");
        for (int i = 0; i < estados.size(); i++) {
            if (i > 0) condicao.append(" or ");
            condicao.append(switch (estados.get(i)) {
                case "ABERTOS" -> "(coalesce(os.aprovado_cliente,false)=false and coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false)";
                case "AUTORIZADOS" -> "(coalesce(os.aprovado_cliente,false)=true and coalesce(st.finaliza_os,false)=false and coalesce(st.cancela_os,false)=false)";
                case "FECHADOS" -> "(coalesce(st.finaliza_os,false)=true and coalesce(st.cancela_os,false)=false)";
                case "CANCELADOS" -> "coalesce(st.cancela_os,false)=true";
                default -> "false";
            });
        }
        condicao.append(')');
        long empresa = TenantContext.getCurrentTenant();
        var p = new MapSqlParameterSource().addValue("empresa", empresa).addValue("inicio", inicio).addValue("fim", fim).addValue("tipos", tipos);
        StringBuilder where = new StringBuilder(" where os.empresa_id=:empresa and ").append(data).append("::date between :inicio and :fim and os.tipo_os in (:tipos) and ").append(condicao);
        if (funcionarios != null && !funcionarios.isEmpty()) { where.append(" and i.mecanico_executor_id in (:funcionarios)"); p.addValue("funcionarios", funcionarios); }
        String sql = "select coalesce(f.nome_completo,'Não atribuído') funcionario,coalesce(a.descricao,'Sem área') area,"+
                "sum(coalesce(i.tempo_execucao_real,0))/60.0 horas_reais,sum(coalesce(i.tempo_execucao_previsto,0))/60.0 horas_previstas,"+
                "count(distinct os.id) ordens,count(i.id) itens from itens_os_servicos i join ordens_servico os on os.id=i.ordem_servico_id and os.empresa_id=:empresa "+
                "left join status_os st on st.id=os.status_id and st.empresa_id=os.empresa_id left join funcionarios f on f.id=i.mecanico_executor_id and f.empresa_id=os.empresa_id "+
                "left join servicos s on s.id=i.servico_id and s.empresa_id=os.empresa_id left join departamentos_contabio a on a.id=s.area_id and a.empresa_id=os.empresa_id"+
                where+" group by funcionario,area order by funcionario,area limit 10000";
        List<Linha> linhas = jdbc.query(sql, p, (r, i) -> new Linha(r.getString("funcionario"), r.getString("area"), r.getBigDecimal("horas_reais"), r.getBigDecimal("horas_previstas"), r.getLong("ordens"), r.getLong("itens")));
        return new Resultado(nomeEmpresa(empresa), inicio.format(FORMATO)+" a "+fim.format(FORMATO), custo, linhas);
    }

    private String nomeEmpresa(long id) { var e=empresas.findById(id).orElseThrow();return e.getNomeFantasia()==null||e.getNomeFantasia().isBlank()?e.getRazaoSocial():e.getNomeFantasia(); }
    public record Opcao(Long id,String nome) {}
    public record Opcoes(String empresaNome,List<Opcao> funcionarios,List<Opcao> subareas) {}
    public record Resultado(String empresa,String periodo,BigDecimal custoPorFuncionario,List<Linha> linhas) {}
    public record Linha(String funcionario,String area,BigDecimal horasReais,BigDecimal horasPrevistas,Long ordens,Long itens) {
        Map<String,Object> paraMapa(){Map<String,Object> m=new HashMap<>();m.put("funcionario",funcionario);m.put("area",area);m.put("horasReais",horasReais);m.put("horasPrevistas",horasPrevistas);m.put("ordens",ordens);m.put("itens",itens);return m;}
    }
}
