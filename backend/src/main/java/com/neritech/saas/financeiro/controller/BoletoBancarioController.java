package com.neritech.saas.financeiro.controller;

import com.neritech.saas.financeiro.dto.BoletoArquivoResponse;
import com.neritech.saas.financeiro.dto.BoletoBancarioResponse;
import com.neritech.saas.financeiro.dto.BoletoTituloDisponivelResponse;
import com.neritech.saas.financeiro.dto.GerarRemessaBoletosRequest;
import com.neritech.saas.financeiro.service.BoletoBancarioService;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/v1/financeiro/boletos")
@RequiredArgsConstructor
public class BoletoBancarioController {
    private final BoletoBancarioService service;
    private final UsuarioService usuarioService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_visualizar_historico_boletos') or hasAuthority('perm_conta_boleto_bancario')")
    public ResponseEntity<Page<BoletoBancarioResponse>> listar(@RequestParam(required = false) String termo,
            @RequestParam(required = false) String numeroOs, Pageable pageable) {
        return ResponseEntity.ok(service.listar(empresaAtual(), termo, numeroOs, pageable));
    }

    @GetMapping("/titulos-disponiveis")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_gerar_arquivo_remessa')")
    public ResponseEntity<Page<BoletoTituloDisponivelResponse>> titulosDisponiveis(
            @RequestParam(required = false) String termo, Pageable pageable) {
        return ResponseEntity.ok(service.titulosDisponiveis(empresaAtual(), termo, pageable));
    }

    @PostMapping(value = "/remessas", produces = "text/csv")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_gerar_arquivo_remessa')")
    public ResponseEntity<byte[]> gerarRemessa(@Valid @RequestBody GerarRemessaBoletosRequest request) {
        byte[] arquivo = service.gerarRemessa(empresaAtual(), usuarioService.getCurrentUser().getId(), request);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=remessa-boletos.csv").body(arquivo);
    }

    @PostMapping(value = "/arquivos-retorno", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_gerar_arquivo_remessa')")
    public ResponseEntity<BoletoArquivoResponse> lerRetorno(@RequestParam("arquivo") MultipartFile arquivo) {
        return ResponseEntity.ok(service.lerRetorno(empresaAtual(), usuarioService.getCurrentUser().getId(), arquivo));
    }

    @GetMapping("/arquivos-retorno")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_visualizar_historico_boletos') or hasAuthority('perm_conta_boleto_bancario')")
    public ResponseEntity<List<BoletoArquivoResponse>> consultarRetornos() {
        return ResponseEntity.ok(service.consultarRetornos(empresaAtual()));
    }

    @PostMapping("/{id}/baixa")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_boleto_bancario')")
    public ResponseEntity<BoletoBancarioResponse> solicitarBaixa(@PathVariable Long id) {
        return ResponseEntity.ok(service.solicitarBaixa(id, empresaAtual()));
    }

    @GetMapping("/{id}/baixa")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_conta_visualizar_historico_boletos') or hasAuthority('perm_conta_boleto_bancario')")
    public ResponseEntity<BoletoBancarioResponse> consultarBaixa(@PathVariable Long id) {
        return ResponseEntity.ok(service.consultarBaixa(id, empresaAtual()));
    }

    private Long empresaAtual() { return usuarioService.getCurrentUser().getEmpresaId(); }
}
