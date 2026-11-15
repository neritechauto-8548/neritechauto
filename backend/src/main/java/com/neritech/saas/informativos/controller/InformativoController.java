package com.neritech.saas.informativos.controller;

import com.neritech.saas.informativos.dto.InformativoOpcoesResponse;
import com.neritech.saas.informativos.dto.InformativoRequest;
import com.neritech.saas.informativos.dto.InformativoResponse;
import com.neritech.saas.informativos.service.InformativoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/v1/informativos")
@RequiredArgsConstructor
public class InformativoController {
    private final InformativoService service;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_informativo_informativos')")
    public List<InformativoResponse> listar(@RequestParam(required = false) String mensagem,
                                           @RequestParam(required = false) Long criadorId,
                                           @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        return service.listar(mensagem, criadorId, data);
    }

    @GetMapping("/opcoes")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_informativo_informativos','perm_informativo_criar_informativo')")
    public InformativoOpcoesResponse opcoes() { return service.opcoes(); }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_informativo_informativos')")
    public InformativoResponse obter(@PathVariable Long id) { return service.obter(id); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_informativo_criar_informativo')")
    public InformativoResponse criar(@RequestBody @Valid InformativoRequest request) { return service.criar(request); }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_informativo_excluir_informativo')")
    public void excluir(@PathVariable Long id) { service.excluir(id); }
}
