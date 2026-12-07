package com.neritech.saas.portalCliente.auth;

import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/portal")
public class PortalAuthController {
    private final PortalAuthService authService;
    private final PortalConviteService conviteService;
    private final PortalEscopoService escopoService;
    private final PortalRecuperacaoService recuperacaoService;
    private final PortalAlteracaoEmailService alteracaoEmailService;

    public PortalAuthController(PortalAuthService authService, PortalConviteService conviteService,
                                PortalEscopoService escopoService, PortalRecuperacaoService recuperacaoService,
                                PortalAlteracaoEmailService alteracaoEmailService) {
        this.authService = authService;
        this.conviteService = conviteService;
        this.escopoService = escopoService;
        this.recuperacaoService = recuperacaoService;
        this.alteracaoEmailService = alteracaoEmailService;
    }

    @PostMapping("/auth/login")
    public ResponseEntity<PortalLoginServidorResposta> login(@Valid @RequestBody PortalLoginRequest request,
                                                              jakarta.servlet.http.HttpServletRequest httpRequest) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(authService.login(request, httpRequest.getRemoteAddr()));
    }

    @PostMapping("/auth/convite/validar")
    public ResponseEntity<PortalConviteValidadoResposta> validarConvite(
            @Valid @RequestBody PortalTokenRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(conviteService.validar(request.token()));
    }

    @PostMapping("/auth/ativar")
    public ResponseEntity<PortalLoginServidorResposta> ativar(
            @Valid @RequestBody PortalAtivacaoRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(conviteService.ativar(request));
    }

    @PostMapping("/auth/recuperar")
    public ResponseEntity<Void> solicitarRecuperacao(@Valid @RequestBody PortalRecuperacaoRequest request,
                                                       jakarta.servlet.http.HttpServletRequest httpRequest) {
        recuperacaoService.solicitar(request, httpRequest.getRemoteAddr());
        return ResponseEntity.accepted().cacheControl(CacheControl.noStore()).build();
    }

    @PostMapping("/auth/redefinir")
    public ResponseEntity<Void> redefinirSenha(@Valid @RequestBody PortalRedefinicaoSenhaRequest request) {
        recuperacaoService.redefinir(request);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @PostMapping("/auth/alteracao-email/solicitar")
    public ResponseEntity<Void> solicitarAlteracaoEmail(@Valid @RequestBody PortalAlteracaoEmailRequest request,
                                                         @AuthenticationPrincipal PortalPrincipal principal) {
        alteracaoEmailService.solicitar(principal, request);
        return ResponseEntity.accepted().cacheControl(CacheControl.noStore()).build();
    }

    @PostMapping("/auth/alteracao-email/confirmar")
    public ResponseEntity<Void> confirmarAlteracaoEmail(@Valid @RequestBody PortalTokenRequest request) {
        alteracaoEmailService.confirmar(request.token());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @PostMapping("/convites/aceitar")
    public ResponseEntity<Void> aceitarConvite(@Valid @RequestBody PortalTokenRequest request,
                                               @AuthenticationPrincipal PortalPrincipal principal) {
        conviteService.aceitar(request.token(), principal);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal PortalPrincipal principal) {
        authService.logout(principal);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @GetMapping("/sessao")
    public ResponseEntity<PortalSessaoResposta> sessao(@AuthenticationPrincipal PortalPrincipal principal) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(authService.consultarSessao(principal));
    }

    @GetMapping("/oficinas")
    public ResponseEntity<List<PortalOficinaResposta>> oficinas(@AuthenticationPrincipal PortalPrincipal principal) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(authService.consultarSessao(principal).oficinas());
    }

    @PostMapping("/oficinas/{idVinculo}/selecionar")
    public ResponseEntity<PortalOficinaSelecionadaResposta> selecionarOficina(
            @AuthenticationPrincipal PortalPrincipal principal, @PathVariable String idVinculo) {
        var escopo = escopoService.exigirVinculoAtivo(principal, idVinculo);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(
                new PortalOficinaSelecionadaResposta(Long.toString(escopo.vinculoId()), escopo.nomeOficina(), "ATIVO"));
    }
}
