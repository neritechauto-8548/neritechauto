package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

@RestController
@RequestMapping("/v1/relatorios")
public class ChecklistRelatorioController {
    private final JasperRelatorioService jasper;
    private final EmpresaRepository empresas;

    public ChecklistRelatorioController(JasperRelatorioService jasper, EmpresaRepository empresas) {
        this.jasper = jasper;
        this.empresas = empresas;
    }

    @GetMapping(value = "/checklist-em-branco", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_lista_verificacao_expressa_visualizar_veiculos')")
    public ResponseEntity<byte[]> checklistEmBranco() {
        var empresa = empresas.findById(TenantAccess.requireCurrent())
                .orElseThrow(() -> new IllegalArgumentException("Empresa autenticada não encontrada."));
        Map<String, Object> params = new java.util.HashMap<>();
        params.putAll(Map.of(
                "empresaNome", java.util.Objects.toString(empresa.getNomeFantasia(), java.util.Objects.toString(empresa.getRazaoSocial(), "Empresa")),
                "empresaCnpj", java.util.Objects.toString(empresa.getCnpj(), ""),
                "emitidoEm", LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm"))
        ));
        byte[] pdf = jasper.gerarRelatorioPdf("checklist_em_branco", params, java.util.List.of(Map.of("value", "blank")));
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=checklist-em-branco.pdf")
                .contentType(MediaType.APPLICATION_PDF).body(pdf);
    }
}
