package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.*;
import com.neritech.saas.financeiro.service.TipoDocumentoFinanceiroService;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/v1/financeiro/tipos-documentos")
@RequiredArgsConstructor
public class TipoDocumentoFinanceiroController {
    private final TipoDocumentoFinanceiroService service;
    private final UsuarioService usuarioService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_tipo_documento_visualizar_tipos_documentos')")
    public List<TipoDocumentoFinanceiroResponse> listar() { return service.listar(empresaId()); }

    @GetMapping("/condicoes-pagamento-fiscal")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_tipo_documento_visualizar_tipos_documentos')")
    public List<CondicaoFiscalTipoDocumentoResponse> listarCondicoesFiscais() { return service.listarCondicoes(empresaId()); }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_tipo_documento_visualizar_tipos_documentos')")
    public TipoDocumentoFinanceiroResponse buscar(@PathVariable Long id) { return service.buscar(empresaId(), id); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('perm_tipo_documento_adicionar_tipos_documentos','perm_tipo_documento_cadastro_tipos_documentos')")
    public TipoDocumentoFinanceiroResponse criar(@Valid @RequestBody TipoDocumentoFinanceiroRequest request) {
        var usuario = usuarioService.getCurrentUser();
        return service.criar(usuario.getEmpresaId(), usuario.getId(), request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_tipo_documento_editar_tipos_documentos')")
    public TipoDocumentoFinanceiroResponse atualizar(@PathVariable Long id, @Valid @RequestBody TipoDocumentoFinanceiroRequest request) {
        return service.atualizar(empresaId(), id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_tipo_documento_excluir_tipos_documentos')")
    public void excluir(@PathVariable Long id) { service.excluir(empresaId(), id); }

    @PostMapping("/{id}/parcelas")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_tipo_documento_editar_tipos_documentos')")
    public TipoDocumentoParcelaResponse criarParcela(@PathVariable Long id, @Valid @RequestBody TipoDocumentoParcelaRequest request) {
        return service.criarParcela(empresaId(), id, request);
    }

    @DeleteMapping("/{id}/parcelas/{parcelaId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_tipo_documento_editar_tipos_documentos')")
    public void excluirParcela(@PathVariable Long id, @PathVariable Long parcelaId) {
        service.excluirParcela(empresaId(), id, parcelaId);
    }

    private Long empresaId() { return usuarioService.getCurrentUser().getEmpresaId(); }
}
