package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.LancamentoMigradoRequest;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.sql.Date;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping({"/v1/financeiro/lancamentos-migrados", "/api/v1/financeiro/lancamentos-migrados"})
@RequiredArgsConstructor
public class LancamentoMigradoController {
    private final JdbcTemplate jdbc;
    private final UsuarioService usuarioService;

    @GetMapping
    public List<Map<String,Object>> listar(@RequestParam(required=false) Long empresaId, @RequestParam(defaultValue="PAGAR") String tipo) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        validarTipo(tipo);
        return jdbc.queryForList("select id, tipo, codigo_origem as codigo, empresa_origem as empresa, descricao, numero_documento as \"numeroDocumento\", favorecido, tipo_documento as \"tipoDocumento\", data_emissao as \"dataEmissao\", data_vencimento as \"dataVencimento\", data_pagamento as \"dataPagamento\", situacao, valor from fin_lancamentos_migrados where empresa_id=? and tipo=? order by id desc", empresa, tipo.toUpperCase());
    }

    @PostMapping("/importar")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String,Integer> importar(@RequestParam(required=false) Long empresaId, @Valid @RequestBody LancamentoMigradoRequest request) {
        Long empresa = empresaId != null ? empresaId : usuarioService.getCurrentUser().getEmpresaId();
        validarTipo(request.tipo());
        if (request.itens().size() > 5000) throw new IllegalArgumentException("Importe no máximo 5.000 linhas por arquivo.");
        int inseridos = 0;
        for (var item : request.itens()) {
            inseridos += jdbc.update("insert into fin_lancamentos_migrados (empresa_id,tipo,codigo_origem,empresa_origem,descricao,numero_documento,favorecido,tipo_documento,data_emissao,data_vencimento,data_pagamento,situacao,valor,criado_por) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?) on conflict (empresa_id,tipo,codigo_origem) do nothing",
                    empresa, request.tipo().toUpperCase(), item.codigoOrigem(), item.empresaOrigem(), item.descricao(), item.numeroDocumento(), item.favorecido(), item.tipoDocumento(), item.dataEmissao() == null ? null : Date.valueOf(item.dataEmissao()), item.dataVencimento() == null ? null : Date.valueOf(item.dataVencimento()), item.dataPagamento() == null ? null : Date.valueOf(item.dataPagamento()), item.situacao(), item.valor(), usuarioService.getCurrentUser().getId());
        }
        return Map.of("recebidos", request.itens().size(), "inseridos", inseridos, "duplicados", request.itens().size()-inseridos);
    }
    private void validarTipo(String tipo) { if (!"PAGAR".equalsIgnoreCase(tipo) && !"RECEBER".equalsIgnoreCase(tipo)) throw new IllegalArgumentException("Tipo deve ser PAGAR ou RECEBER."); }
}
