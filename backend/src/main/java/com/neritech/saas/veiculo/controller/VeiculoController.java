package com.neritech.saas.veiculo.controller;

import com.neritech.saas.veiculo.dto.VeiculoRequest;
import com.neritech.saas.veiculo.dto.VeiculoResponse;
import com.neritech.saas.veiculo.dto.FiltroVeiculos;
import com.neritech.saas.veiculo.service.VeiculoService;
import com.neritech.saas.veiculo.service.HistoricoCadastroVeiculo;
import com.neritech.saas.veiculo.service.ArmazenamentoFotoVeiculo;
import com.neritech.saas.common.tenancy.TenantAccess;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/v1/veiculos")
public class VeiculoController {

    private final VeiculoService service;
    private final ArmazenamentoFotoVeiculo fotos;

    public VeiculoController(VeiculoService service, ArmazenamentoFotoVeiculo fotos) {
        this.service = service;
        this.fotos = fotos;
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('VEICULO_CRIAR','perm_cliente_criar_veiculo')")
    public ResponseEntity<VeiculoResponse> create(@RequestBody @Valid VeiculoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('VEICULO_EDITAR','perm_cliente_editar_veiculo')")
    public ResponseEntity<VeiculoResponse> update(@PathVariable Long id, @RequestBody @Valid VeiculoRequest request,
            @RequestHeader(name = "If-Match", required = false) Integer versao) {
        return ResponseEntity.ok(service.update(id, request, versao));
    }

    @GetMapping("/{id}/movimentos")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','VEICULO_VISUALIZAR','perm_cliente_visualizar_veiculo')")
    public List<HistoricoCadastroVeiculo.Movimento> listarMovimentos(@PathVariable Long id) {
        return service.movimentos(id);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','VEICULO_VISUALIZAR','perm_cliente_visualizar_veiculo')")
    public ResponseEntity<VeiculoResponse> findById(@PathVariable Long id) {
        return ResponseEntity.ok(service.findById(id));
    }

    @PostMapping(value = "/{id}/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('VEICULO_EDITAR','perm_cliente_editar_veiculo')")
    public ResponseEntity<Void> salvarFoto(@PathVariable Long id, @RequestParam("arquivo") MultipartFile arquivo) {
        service.findById(id);
        fotos.salvar(TenantAccess.requireCurrent(), id, arquivo);
        return ResponseEntity.noContent().build();
    }

    @GetMapping(value = "/{id}/foto")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','VEICULO_VISUALIZAR','perm_cliente_visualizar_veiculo')")
    public ResponseEntity<Resource> obterFoto(@PathVariable Long id) throws java.io.IOException {
        service.findById(id);
        Long empresaId = TenantAccess.requireCurrent();
        if (!fotos.existe(empresaId, id)) {
            return ResponseEntity.noContent().build();
        }
        Resource arquivo = fotos.carregar(empresaId, id);
        try (var leitura = new java.io.BufferedInputStream(arquivo.getInputStream())) {
            String tipo = java.net.URLConnection.guessContentTypeFromStream(leitura);
            return ResponseEntity.ok().header("X-Content-Type-Options", "nosniff")
                    .contentType(MediaType.parseMediaType(tipo == null ? "application/octet-stream" : tipo)).body(arquivo);
        }
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','VEICULO_VISUALIZAR','perm_cliente_visualizar_veiculo')")
    public ResponseEntity<List<VeiculoResponse>> findAll(@RequestParam(required = false) Long clienteId) {
        if (clienteId != null) {
            return ResponseEntity.ok(service.findByCliente(clienteId));
        }
        return ResponseEntity.ok(service.findAll());
    }

    @GetMapping({"/interno/placa/{placa}", "/placa/{placa}"})
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','VEICULO_VISUALIZAR','perm_cliente_visualizar_veiculo')")
    public ResponseEntity<VeiculoResponse> consultarCadastroInterno(@PathVariable String placa) {
        return service.findInternoByPlaca(placa).map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/pagina")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','VEICULO_VISUALIZAR','perm_cliente_visualizar_veiculo')")
    public Page<VeiculoResponse> listarPagina(@ModelAttribute FiltroVeiculos filtro,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "recentes") String ordem) {
        return service.paginar(filtro, page, size, ordem);
    }

    @GetMapping("/interno/chassi/{chassi}")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_USUARIO','VEICULO_VISUALIZAR','perm_cliente_visualizar_veiculo')")
    public ResponseEntity<VeiculoResponse> consultarCadastroInternoPorChassi(@PathVariable String chassi) {
        return service.findInternoByChassi(chassi)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('VEICULO_EXCLUIR','perm_cliente_excluir_veiculo')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        fotos.excluir(TenantAccess.requireCurrent(), id);
        return ResponseEntity.noContent().build();
    }
}
