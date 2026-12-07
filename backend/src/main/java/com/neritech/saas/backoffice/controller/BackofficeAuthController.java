package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeLoginRequest;
import com.neritech.saas.backoffice.dto.BackofficeMeResponse;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.security.BackofficeSessionFilter;
import com.neritech.saas.backoffice.service.BackofficeAuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/backoffice/auth")
@RequiredArgsConstructor
@Tag(name = "Backoffice — autenticação", description = "Sessões administrativas independentes do SaaS")
public class BackofficeAuthController {
    private final BackofficeAuthService auth;
    @Value("${neritech.backoffice.cookie-secure:false}")
    private boolean cookieSecure;

    @PostMapping("/login")
    @Operation(summary = "Entrar no Backoffice com senha e MFA")
    public ResponseEntity<BackofficeMeResponse> entrar(@RequestBody @Valid BackofficeLoginRequest request,
                                                       HttpServletRequest servletRequest,
                                                       HttpServletResponse servletResponse) {
        var resultado = auth.entrar(request.email(), request.senha(), request.codigoMfa(),
                servletRequest.getRemoteAddr(), servletRequest.getHeader("User-Agent"));
        servletResponse.addHeader(HttpHeaders.SET_COOKIE, cookie(resultado.token(), authMaxAge(resultado.expiraEm()), servletRequest).toString());
        return ResponseEntity.ok(BackofficeMeResponse.de(resultado.identidade()));
    }

    @GetMapping("/me")
    @Operation(summary = "Consultar a identidade administrativa da sessão")
    public BackofficeMeResponse me(@AuthenticationPrincipal BackofficeIdentity identidade) {
        return BackofficeMeResponse.de(identidade);
    }

    @PostMapping("/logout")
    @Operation(summary = "Revogar a sessão administrativa atual")
    public ResponseEntity<Void> sair(@AuthenticationPrincipal BackofficeIdentity identidade,
                                     HttpServletRequest request, HttpServletResponse response) {
        auth.sair(tokenDaRequisicao(request), identidade, request.getRemoteAddr(), request.getHeader("User-Agent"));
        response.addHeader(HttpHeaders.SET_COOKIE, cookie("", 0, request).toString());
        return ResponseEntity.noContent().build();
    }

    private ResponseCookie cookie(String valor, long maxAge, HttpServletRequest request) {
        return ResponseCookie.from(BackofficeSessionFilter.COOKIE, valor)
                .httpOnly(true).secure(cookieSecure).sameSite("Strict")
                .path(request.getContextPath() + "/v1/backoffice").maxAge(maxAge).build();
    }

    private long authMaxAge(java.time.Instant expiraEm) {
        return Math.max(0, java.time.Duration.between(java.time.Instant.now(), expiraEm).toSeconds());
    }

    private String tokenDaRequisicao(HttpServletRequest request) {
        if (request.getCookies() == null) return null;
        for (Cookie cookie : request.getCookies()) {
            if (BackofficeSessionFilter.COOKIE.equals(cookie.getName())) return cookie.getValue();
        }
        return null;
    }
}
