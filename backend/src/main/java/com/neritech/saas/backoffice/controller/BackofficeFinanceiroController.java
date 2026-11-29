package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeFinanceiroItem;
import com.neritech.saas.backoffice.dto.BackofficeFinanceiroResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.service.BackofficeFinanceiroService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/v1/backoffice/financeiro")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('financeiro.visualizar')")
@Tag(name = "Backoffice — financeiro da plataforma")
public class BackofficeFinanceiroController {
    private final BackofficeFinanceiroService service;

    @GetMapping("/pagamentos")
    @Operation(summary = "Consultar pagamentos registrados pelos eventos Stripe")
    public BackofficePageResponse<BackofficeFinanceiroItem> pagamentos(
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho,
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String moeda,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim) {
        return service.listar(pagina, tamanho, busca, status, moeda, dataInicio, dataFim);
    }

    @GetMapping("/resumo")
    @Operation(summary = "Resumir valores confirmados, pendentes e recusados por moeda")
    public BackofficeFinanceiroResumo resumo(
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String moeda,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim) {
        return service.resumir(busca, status, moeda, dataInicio, dataFim);
    }
}
