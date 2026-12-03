package com.neritech.saas.estoque.controller;

import com.neritech.saas.estoque.service.EntregaMateriaisService;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import com.neritech.saas.common.tenancy.TenantContext;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.dao.EmptyResultDataAccessException;

@RestController
@RequestMapping("/v1/entregas-materiais")
@PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','OS_EDITAR','perm_material_entrega_materiais','perm_material_visualizar_entrega_materiais','perm_material_entregar_material','perm_material_devolver_material')")
public class EntregaMateriaisController {
    private final EntregaMateriaisService service;
    private final JasperRelatorioService jasper;
    private final JdbcTemplate jdbc;

    public EntregaMateriaisController(EntregaMateriaisService service, JasperRelatorioService jasper, JdbcTemplate jdbc) {
        this.service=service; this.jasper=jasper; this.jdbc=jdbc;
    }

    @GetMapping public List<Map<String,Object>> listar(@RequestParam(defaultValue="") String busca) { return service.listar(busca); }
    @GetMapping("/opcoes") public Map<String,Object> opcoes() { return service.opcoes(); }
    @GetMapping("/empresa") public Map<String,Object> empresa() { return service.empresaAtual(); }
    @GetMapping("/ordens") public List<Map<String,Object>> ordens(@RequestParam(defaultValue="") String busca) { return service.ordens(busca); }
    @GetMapping("/catalogo") public List<Map<String,Object>> catalogo(@RequestParam String tipo, @RequestParam(required=false) Long ordemId, @RequestParam(defaultValue="") String busca) { return service.catalogo(tipo,ordemId,busca); }
    @GetMapping("/devolucoes-pendentes") public List<Map<String,Object>> pendentes(@RequestParam(defaultValue="") String busca) { return service.pendentesDevolucao(busca); }
    @GetMapping("/{id}") public Map<String,Object> obter(@PathVariable Long id) { return service.obter(id); }
    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','OS_EDITAR','perm_material_entrega_materiais') or (#body['tipo'] == 'DEVOLUCAO' and hasAuthority('perm_material_devolver_material')) or (#body['tipo'] != 'DEVOLUCAO' and hasAuthority('perm_material_entregar_material'))")
    public ResponseEntity<Map<String,Object>> criar(@RequestBody Map<String,Object> body, @AuthenticationPrincipal UserDetails principal) { return ResponseEntity.status(201).body(service.criar(body,principal)); }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String,String>> validar(IllegalArgumentException ex) { return ResponseEntity.unprocessableEntity().body(Map.of("message",ex.getMessage())); }

    @ExceptionHandler(DateTimeParseException.class)
    public ResponseEntity<Map<String,String>> dataInvalida(DateTimeParseException ex) {
        return ResponseEntity.unprocessableEntity().body(Map.of("message", "Data da operação inválida. Use o formato AAAA-MM-DD."));
    }

    @ExceptionHandler(EmptyResultDataAccessException.class)
    public ResponseEntity<Map<String,String>> naoEncontrado(EmptyResultDataAccessException ex) { return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message","Registro de entrega/devolução não encontrado para a empresa atual.")); }

    @GetMapping(value="/{id}/relatorio", produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> relatorio(@PathVariable Long id) {
        Long empresaId=TenantContext.getCurrentTenant();
        Map<String,Object> cab=service.obter(id);
        Map<String,Object> empresa=jdbc.queryForMap("select coalesce(nome_fantasia,razao_social,'Neritech Auto') as nome,coalesce(cnpj,'') as cnpj from empresa where id=?",empresaId);
        List<Map<String,Object>> itens=(List<Map<String,Object>>)cab.get("itens");
        Map<String,Object> params=new HashMap<>();
        params.put("NOME_EMPRESA",empresa.get("nome"));params.put("CNPJ_EMPRESA",empresa.get("cnpj"));
        params.put("TITULO", "DEVOLUCAO".equals(cab.get("tipo"))?"Devolução de material":"Entrega de material");
        params.put("DATA_OPERACAO",cab.get("data").toString());params.put("ENTREGUE_POR",cab.get("entreguePor"));params.put("RECEBIDO_POR",cab.get("recebidoPor"));
        params.put("TOTAL_ITENS",itens.size());params.put("TOTAL_QUANTIDADE",itens.stream().mapToDouble(i->((Number)i.get("quantidade")).doubleValue()).sum());
        byte[] pdf=jasper.gerarRelatorioPdf("entrega_materiais",params,itens);
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=entrega-material-"+id+".pdf").contentType(MediaType.APPLICATION_PDF).body(pdf);
    }
}
