package com.neritech.saas.empresa.controller;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.dto.ConfiguracaoEmpresaRequest;
import com.neritech.saas.empresa.dto.ConfiguracaoEmpresaResponse;
import com.neritech.saas.empresa.dto.ConfiguracaoOficinaRequest;
import com.neritech.saas.empresa.dto.ConfiguracaoOficinaResponse;
import com.neritech.saas.empresa.dto.EmpresaRequest;
import com.neritech.saas.empresa.dto.EmpresaResponse;
import com.neritech.saas.empresa.dto.EnderecoEmpresaRequest;
import com.neritech.saas.empresa.dto.EnderecoEmpresaResponse;
import com.neritech.saas.empresa.mapper.EmpresaMapper;
import com.neritech.saas.empresa.service.EmpresaService;
import com.neritech.saas.empresa.service.EmpresaAlteracaoService;
import com.neritech.saas.empresa.service.EnderecoEmpresaService;
import com.neritech.saas.empresa.service.ConfiguracaoEmpresaService;
import com.neritech.saas.empresa.service.ConfiguracaoOficinaService;
import com.neritech.saas.empresa.dto.EmpresaAlteracaoResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import com.neritech.saas.empresa.service.EmpresaLogoStorageService;
import com.neritech.saas.empresa.service.ContatoEmpresaService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/v1/empresas")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_CONFIG_SISTEMA') or hasAuthority('ADM_EMPRESA')")
@Tag(name = "Empresas", description = "Endpoints para gestão de empresas")
public class EmpresaController {

    private final EmpresaService service;
    private final EmpresaLogoStorageService logoStorageService;
    private final EmpresaAlteracaoService auditoria;
    private final ContatoEmpresaService contatos;
    private final EnderecoEmpresaService enderecos;
    private final ConfiguracaoEmpresaService configuracaoEmpresa;
    private final ConfiguracaoOficinaService configuracaoOficina;

    public EmpresaController(EmpresaService service, EmpresaLogoStorageService logoStorageService,
            EmpresaAlteracaoService auditoria, ContatoEmpresaService contatos, EnderecoEmpresaService enderecos,
            ConfiguracaoEmpresaService configuracaoEmpresa, ConfiguracaoOficinaService configuracaoOficina) {
        this.service = service;
        this.logoStorageService = logoStorageService;
        this.auditoria = auditoria;
        this.contatos = contatos;
        this.enderecos = enderecos;
        this.configuracaoEmpresa = configuracaoEmpresa;
        this.configuracaoOficina = configuracaoOficina;
    }

    @GetMapping("/{id}")
    @Operation(summary = "Buscar empresa", description = "Busca uma empresa pelo ID")
    public ResponseEntity<EmpresaResponse> getById(@PathVariable Long id) {
        Empresa e = service.findById(TenantAccess.require(id));
        EmpresaResponse resposta = service.respostaCadastro(e);
        resposta.setContatos(contatos.listar(id));
        return ResponseEntity.ok(resposta);
    }

    @GetMapping
    @Operation(summary = "Listar empresa", description = "Lista empresas com filtros opcionais de CNPJ e razÃ£o social")
    public ResponseEntity<Page<EmpresaResponse>> list(
            @RequestParam(required = false) String cnpj,
            @RequestParam(required = false) String razaoSocial,
            Pageable pageable) {
        // A empresa da sessão é a única empresa acessível nesta API.
        // Não paginar uma consulta global para depois filtrá-la: isso expõe
        // os metadados (totalElements) de outras empresas.
        Empresa own = service.findById(TenantAccess.requireCurrent());
        boolean matchesCnpj = cnpj == null || cnpj.isBlank() || cnpj.equals(own.getCnpj());
        boolean matchesName = razaoSocial == null || razaoSocial.isBlank()
                || (own.getRazaoSocial() != null
                    && own.getRazaoSocial().toLowerCase(Locale.ROOT)
                        .contains(razaoSocial.toLowerCase(Locale.ROOT)));
        boolean matches = matchesCnpj && matchesName;
        List<EmpresaResponse> content = matches && pageable.getOffset() == 0
                ? List.of(EmpresaMapper.toResponse(own)) : List.of();
        content.forEach(item -> item.setContatos(contatos.listar(item.getId())));
        return ResponseEntity.ok(new PageImpl<>(content, pageable, matches ? 1L : 0L));
    }

    @GetMapping("/{id}/historico")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_CONFIG_SISTEMA') or hasAuthority('ADM_EMPRESA')")
    @Operation(summary = "Histórico versionado das alterações da empresa")
    public ResponseEntity<Page<EmpresaAlteracaoResponse>> historico(
            @PathVariable Long id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(auditoria.historico(TenantAccess.require(id), page, size));
    }

    @PostMapping
    // Provisionamento de tenants exige um fluxo de cadastro separado e confiável.
    // Permissões atribuídas dentro de um tenant não podem criar outros tenants.
    @PreAuthorize("denyAll()")
    @Operation(summary = "Criar empresa", description = "Cria uma nova empresa")
    public ResponseEntity<EmpresaResponse> create(@Valid @RequestBody EmpresaRequest request) {
        Empresa toCreate = EmpresaMapper.toEntity(request);
        Empresa created = service.create(toCreate);
        return ResponseEntity.status(HttpStatus.CREATED).body(EmpresaMapper.toResponse(created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_CONFIG_SISTEMA') or hasAuthority('ADM_EMPRESA')")
    @Transactional
    @Operation(summary = "Atualizar empresa", description = "Atualiza os dados de uma empresa existente")
    public ResponseEntity<EmpresaResponse> update(@PathVariable Long id, @Valid @RequestBody EmpresaRequest request) {
        TenantAccess.require(id);
        if (request.getVersao() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A versão da empresa é obrigatória para atualização.");
        }
        return ResponseEntity.ok(atualizarCadastro(id, request.getVersao(), request));
    }

    @PutMapping("/{id}/dados-gerais")
    @Transactional
    public DadosGeraisSalvos salvarDadosGerais(@PathVariable Long id, @Valid @RequestBody DadosGeraisRequest request) {
        var empresa = atualizarCadastro(id, request.versao(), request.empresa());
        var endereco = request.endereco();
        var configEmp = request.configEmp();
        var oficina = request.oficina();
        return new DadosGeraisSalvos(empresa,
                endereco == null ? null : endereco.id() == null ? enderecos.create(endereco.dados())
                        : enderecos.update(endereco.id(), endereco.dados()),
                configEmp == null ? null : configEmp.id() == null ? configuracaoEmpresa.create(configEmp.dados())
                        : configuracaoEmpresa.update(configEmp.id(), configEmp.dados()),
                oficina == null ? null : oficina.id() == null ? configuracaoOficina.create(oficina.dados())
                        : configuracaoOficina.update(oficina.id(), oficina.dados()));
    }

    private EmpresaResponse atualizarCadastro(Long id, Integer versao, EmpresaRequest request) {
        Empresa saved = service.atualizarDadosGerais(id, versao, request);
        if (request != null && request.getContatos() != null) contatos.substituir(id, request.getContatos());
        EmpresaResponse resposta = service.respostaCadastro(saved);
        resposta.setContatos(contatos.listar(id));
        return resposta;
    }

    public record Alteracao<T>(Long id, @NotNull @Valid T dados) {}

    public record DadosGeraisRequest(@NotNull Integer versao, @Valid EmpresaRequest empresa,
            @Valid Alteracao<EnderecoEmpresaRequest> endereco,
            @Valid Alteracao<ConfiguracaoEmpresaRequest> configEmp,
            @Valid Alteracao<ConfiguracaoOficinaRequest> oficina) {}

    public record DadosGeraisSalvos(EmpresaResponse empresa, EnderecoEmpresaResponse endereco,
            ConfiguracaoEmpresaResponse configEmp, ConfiguracaoOficinaResponse oficina) {}

    @DeleteMapping("/{id}")
    @PreAuthorize("denyAll()")
    @Operation(summary = "Deletar empresa", description = "Remove uma empresa pelo ID")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        TenantAccess.require(id);
        service.delete(id);
    }

    @PostMapping("/{id}/logo")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_CONFIG_SISTEMA') or hasAuthority('ADM_EMPRESA')")
    @Operation(summary = "Upload da logomarca", description = "Realiza o upload da imagem da logomarca da empresa")
    public ResponseEntity<EmpresaResponse> uploadLogo(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        TenantAccess.require(id); // Validar ANTES de persistir o arquivo.
        String anterior = service.findById(id).getLogoPath();
        String path = logoStorageService.store(id, file);
        try {
            Empresa saved = service.updateLogoPath(id, path);
            if (!java.util.Objects.equals(anterior, path)) logoStorageService.delete(anterior);
            return ResponseEntity.ok(EmpresaMapper.toResponse(saved));
        } catch (RuntimeException falha) {
            logoStorageService.delete(path);
            throw falha;
        }
    }

    @DeleteMapping("/{id}/logo")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('GERAL_CONFIG_SISTEMA') or hasAuthority('ADM_EMPRESA')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeLogo(@PathVariable Long id) {
        TenantAccess.require(id);
        String anterior = service.findById(id).getLogoPath();
        service.updateLogoPath(id, null);
        logoStorageService.delete(anterior);
    }

    @GetMapping("/{id}/logo")
    @Operation(summary = "Obter logomarca da empresa", description = "Retorna a imagem da logomarca da empresa")
    public ResponseEntity<org.springframework.core.io.Resource> getLogo(@PathVariable Long id) {
        Empresa e = service.findById(TenantAccess.require(id));
        if (e.getLogoPath() == null || e.getLogoPath().isBlank()) {
            return ResponseEntity.notFound().build();
        }
        String contentType = logoStorageService.mediaType(e.getLogoPath());
        org.springframework.core.io.Resource r = logoStorageService.load(e.getLogoPath());
        return ResponseEntity.ok()
                .contentType(org.springframework.http.MediaType.parseMediaType(contentType))
                .body(r);
    }
}
