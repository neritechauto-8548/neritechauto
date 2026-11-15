package com.neritech.saas.integracao.controller;

import com.neritech.saas.integracao.service.ConfiguracaoIntegracaoEmpresaService;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/configuracoes-integracoes")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_CONFIG_SISTEMA')")
public class ConfiguracaoIntegracaoEmpresaController {
    private final ConfiguracaoIntegracaoEmpresaService servico;

    @GetMapping
    public List<Map<String, Object>> listar() { return servico.listar(); }

    @GetMapping("/empresa")
    public Map<String, Object> empresaAtual() { return servico.empresaAtual(); }

    @PutMapping("/{integracao}")
    public Map<String, Object> salvar(@PathVariable String integracao,
            @RequestBody ConfiguracaoIntegracaoEmpresaService.RequisicaoConfiguracao pedido) {
        return servico.salvar(integracao, pedido);
    }
}
