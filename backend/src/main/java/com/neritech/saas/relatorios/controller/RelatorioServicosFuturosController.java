package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.time.LocalDate;
import java.time.LocalTime;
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
@RequestMapping("/v1/relatorios/servicos-futuros")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioServicosFuturosController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioServicosFuturosController(NamedParameterJdbcTemplate jdbc, EmpresaRepository empresas, JasperRelatorioService jasper) {
        this.jdbc = jdbc; this.empresas = empresas; this.jasper = jasper;
    }

    @GetMapping
    public Resultado consultar(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim) {
        return consultarInterno(dataInicio, dataFim);
    }

    @GetMapping(value="/pdf", produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(@RequestParam LocalDate dataInicio, @RequestParam LocalDate dataFim) {
        Resultado resultado = consultarInterno(dataInicio, dataFim);
        long empresaId = TenantContext.getCurrentTenant();
        var empresa = empresas.findById(empresaId).orElseThrow();
        Map<String,Object> parametros = new HashMap<>();
        parametros.put("NOME_EMPRESA", empresa.getNomeFantasia() != null ? empresa.getNomeFantasia() : empresa.getRazaoSocial());
        parametros.put("PERIODO", resultado.periodo());
        parametros.put("EMISSAO", LocalDate.now().format(DATA));
        parametros.put("HORA", LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss")));
        byte[] bytes = jasper.gerarRelatorioPdf("relatorio_servicos_futuros", parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=relatorio-servicos-futuros.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(bytes);
    }

    private Resultado consultarInterno(LocalDate inicio, LocalDate fim) {
        if (inicio == null || fim == null || inicio.isAfter(fim) || fim.isAfter(inicio.plusMonths(12).minusDays(1)))
            throw new IllegalArgumentException("Informe um período válido de até 12 meses.");
        long empresaId = TenantContext.getCurrentTenant();
        String sql = "select a.id,a.numero_agendamento,a.data_agendamento,a.hora_inicio,c.nome_completo cliente,coalesce(v.placa,'') placa,coalesce(m.nome,'') veiculo,coalesce(a.servicos_solicitados,'') servicos,a.status " +
                "from agd_agendamentos a join cliente c on c.id=a.cliente_id and c.empresa_id=a.empresa_id " +
                "left join veiculos v on v.id=a.veiculo_id and v.empresa_id=a.empresa_id " +
                "left join modelos_veiculos m on m.id=v.modelo_id and m.empresa_id=v.empresa_id " +
                "where a.empresa_id=:empresa and a.data_agendamento between :inicio and :fim and a.status in ('AGENDADO','CONFIRMADO') " +
                "order by a.data_agendamento,a.hora_inicio,a.id";
        List<Linha> linhas = jdbc.query(sql, Map.of("empresa",empresaId,"inicio",inicio,"fim",fim), (r,n) ->
                new Linha(r.getLong("id"),r.getString("numero_agendamento"),r.getDate("data_agendamento").toLocalDate().format(DATA),
                        r.getTime("hora_inicio").toLocalTime().format(DateTimeFormatter.ofPattern("HH:mm")),r.getString("cliente"),
                        r.getString("placa"),r.getString("veiculo"),r.getString("servicos"),r.getString("status")));
        return new Resultado(inicio.format(DATA)+" - "+fim.format(DATA),linhas);
    }

    public record Resultado(String periodo,List<Linha> linhas) {}
    public record Linha(Long id,String numeroAgendamento,String data,String hora,String cliente,String placa,String veiculo,String servicos,String status) {
        Map<String,Object> paraMapa(){Map<String,Object> linha=new HashMap<>();linha.put("numeroAgendamento",numeroAgendamento);linha.put("data",data);linha.put("hora",hora);linha.put("cliente",cliente);linha.put("placa",placa);linha.put("veiculo",veiculo);linha.put("servicos",servicos);linha.put("status",status);return linha;}
    }
}
