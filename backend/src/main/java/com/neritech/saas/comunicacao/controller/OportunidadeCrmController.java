package com.neritech.saas.comunicacao.controller;

import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import com.neritech.saas.comunicacao.dto.OportunidadeCrmLinhaResponse;
import com.neritech.saas.comunicacao.dto.OportunidadeCrmResponse;
import com.neritech.saas.comunicacao.service.OportunidadeCrmService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/comunicacao/oportunidades/crm")
@RequiredArgsConstructor
public class OportunidadeCrmController {
    private final OportunidadeCrmService service;

    @GetMapping
    public List<OportunidadeCrmResponse> resumo() { return service.resumo(); }

    @GetMapping("/{publico}")
    public List<OportunidadeCrmLinhaResponse> listar(@PathVariable PublicoCrmTemplate publico) {
        return service.listar(publico);
    }
}
