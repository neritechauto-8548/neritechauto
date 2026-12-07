package com.neritech.saas.portalCliente.auth;

import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/v1/portal")
public class PortalAuthController {
    private final PortalAuthService authService;

    public PortalAuthController(PortalAuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/auth/login")
    public ResponseEntity<PortalLoginServidorResposta> login(@Valid @RequestBody PortalLoginRequest request,
                                                              jakarta.servlet.http.HttpServletRequest httpRequest) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(authService.login(request, httpRequest.getRemoteAddr()));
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
}
