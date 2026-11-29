package com.neritech.saas.trial.controller;

import com.neritech.saas.trial.dto.TrialRegisterRequest;
import com.neritech.saas.trial.dto.TrialRegisterResponse;
import com.neritech.saas.trial.service.TrialService;
import com.neritech.saas.trial.service.TrialRequestThrottle;
import com.neritech.saas.trial.service.DocumentoSegurancaService;
import com.neritech.saas.empresa.service.StripeTrialService;
import com.neritech.saas.common.mail.EmailService;
import com.neritech.saas.empresa.dto.PlanoAssinaturaResponse;
import com.neritech.saas.empresa.service.PlanoAssinaturaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/public/trial")
@RequiredArgsConstructor
@Tag(name = "Trial", description = "Endpoints para registro de teste gratuito")
public class TrialController {

    private final TrialService trialService;
    private final PlanoAssinaturaService planoAssinaturaService;
    private final TrialRequestThrottle throttle;
    private final DocumentoSegurancaService documentoSegurancaService;
    private final StripeTrialService stripeTrial;
    private final EmailService emailService;

    @org.springframework.beans.factory.annotation.Value("${trial.legal.version:}")
    private String legalVersion;
    @org.springframework.beans.factory.annotation.Value("${trial.legal.terms-url:}")
    private String termsUrl;
    @org.springframework.beans.factory.annotation.Value("${trial.legal.privacy-url:}")
    private String privacyUrl;

    public record TrialStatus(boolean available, String legalVersion, String termsUrl, String privacyUrl, Integer trialDays) {}
    public record CodigoRequest(java.util.UUID pendingId, String code) {}
    public record ConcluirRequest(java.util.UUID pendingId) {}
    public record AtualizarCadastroRequest(java.util.UUID pendingId, @Valid TrialRegisterRequest cadastro) {}

    @GetMapping("/status")
    public TrialStatus status() {
        boolean legalConfigurado = legalVersion != null && !legalVersion.isBlank() && termsUrl != null
                && termsUrl.startsWith("https://") && privacyUrl != null && privacyUrl.startsWith("https://");
        boolean identidadeConfigurada = documentoSegurancaService.isConfigured();
        boolean emailConfigurado = emailService.isPasswordResetConfigured();
        boolean stripeConfigurado = stripeTrial.planoConfigurado().isPresent();
        boolean available = legalConfigurado && identidadeConfigurada && emailConfigurado && stripeConfigurado;
        return new TrialStatus(available, available ? legalVersion : null,
                available ? termsUrl : null, available ? privacyUrl : null, available ? stripeTrial.duracaoDias() : null);
    }

    @GetMapping("/plans")
    @Operation(summary = "Listar os dois planos comerciais públicos")
    public java.util.List<PlanoAssinaturaResponse> plans() {
        return planoAssinaturaService.findPublicPlans();
    }

    @PostMapping("/register")
    @Operation(summary = "Iniciar cadastro para o teste grátis")
    public ResponseEntity<TrialRegisterResponse> register(@Valid @RequestBody TrialRegisterRequest request,
            jakarta.servlet.http.HttpServletRequest servletRequest) {
        if (!status().available()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "Cadastro ainda não disponível.");
        }
        throttle.checkAndRecord(request.getEmail(), servletRequest.getRemoteAddr());
        try {
            TrialRegisterResponse response = trialService.registerTrial(request, servletRequest.getRemoteAddr());
            return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(
                    TrialRegisterResponse.builder()
                            .success(false)
                            .message(e.getMessage())
                            .build());
        }
    }

    @PostMapping("/update")
    @Operation(summary = "Corrigir cadastro pendente sem perder o identificador de verificação")
    public ResponseEntity<TrialRegisterResponse> update(@Valid @RequestBody AtualizarCadastroRequest request,
            jakarta.servlet.http.HttpServletRequest servletRequest) {
        if (!status().available()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "Cadastro ainda não disponível.");
        }
        if (request == null || request.cadastro() == null || request.pendingId() == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Identificador e dados do cadastro são obrigatórios.");
        }
        throttle.checkAndRecord(request.cadastro().getEmail(), servletRequest.getRemoteAddr());
        try {
            var response = trialService.atualizarCadastroPendente(request.pendingId(), request.cadastro(), servletRequest.getRemoteAddr());
            return ResponseEntity.accepted().body(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(TrialRegisterResponse.builder().success(false).message(e.getMessage()).build());
        }
    }

    @PostMapping("/verify-email")
    public ResponseEntity<TrialRegisterResponse> verifyEmail(@RequestBody CodigoRequest request) {
        return ResponseEntity.ok(trialService.verificarCodigo(request.pendingId(), "EMAIL", request.code()));
    }

    @PostMapping("/verify-phone")
    public ResponseEntity<TrialRegisterResponse> verifyPhone(@RequestBody CodigoRequest request) {
        return ResponseEntity.ok(trialService.verificarCodigo(request.pendingId(), "CELULAR", request.code()));
    }

    @PostMapping("/complete")
    public ResponseEntity<TrialRegisterResponse> complete(@RequestBody ConcluirRequest request) {
        return ResponseEntity.ok(trialService.concluirCadastro(request.pendingId()));
    }
}
