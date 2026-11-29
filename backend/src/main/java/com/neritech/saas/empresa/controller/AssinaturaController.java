package com.neritech.saas.empresa.controller;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.dto.AssinaturaDTO;
import com.neritech.saas.empresa.dto.PlanoAssinaturaResponse;
import com.neritech.saas.empresa.service.AssinaturaService;
import com.neritech.saas.empresa.service.StripeCheckoutService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/v1/assinatura")
@Tag(name = "Assinatura", description = "Assinatura comercial da oficina")
@RequiredArgsConstructor
public class AssinaturaController {
    private final AssinaturaService assinaturaService;

    @GetMapping("/status")
    @Operation(summary = "Consultar assinatura da oficina autenticada")
    public AssinaturaDTO status() {
        return assinaturaService.status(TenantAccess.requireCurrent());
    }

    /** Compatibilidade temporária: o ID informado precisa ser exatamente o tenant do JWT. */
    @GetMapping("/status/{empresaId}")
    public AssinaturaDTO statusLegado(@PathVariable Long empresaId) {
        TenantAccess.require(empresaId);
        return assinaturaService.status(empresaId);
    }

    @GetMapping("/planos")
    public List<PlanoAssinaturaResponse> planos() {
        return assinaturaService.planos();
    }

    @GetMapping("/pagamentos")
    public List<Map<String, Object>> pagamentos() {
        return assinaturaService.pagamentos(TenantAccess.requireCurrent());
    }

    @PostMapping("/checkout")
    @Operation(summary = "Criar checkout para um plano e periodicidade disponíveis")
    public ResponseEntity<Map<String, String>> checkout(@RequestBody StripeCheckoutService.CheckoutRequest request) {
        var result = assinaturaService.checkout(TenantAccess.requireCurrent(), request);
        if (result.url() == null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                "Não foi possível iniciar o checkout. Tente novamente.");
        return ResponseEntity.ok(Map.of("url", result.url(), "status", result.status()));
    }

    @PostMapping("/portal")
    public ResponseEntity<Map<String, String>> portal() {
        try {
            return ResponseEntity.ok(Map.of("url", assinaturaService.portal(TenantAccess.requireCurrent())));
        } catch (com.stripe.exception.StripeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Não foi possível abrir o portal de cobrança.");
        }
    }

    @PostMapping("/cancelar")
    public ResponseEntity<Void> cancelar() {
        try {
            assinaturaService.cancelar(TenantAccess.requireCurrent());
            return ResponseEntity.noContent().build();
        } catch (com.stripe.exception.StripeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Não foi possível agendar o cancelamento.");
        }
    }

    @PostMapping("/reativar")
    public ResponseEntity<Void> reativar() {
        try {
            assinaturaService.reativar(TenantAccess.requireCurrent());
            return ResponseEntity.noContent().build();
        } catch (com.stripe.exception.StripeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Não foi possível reativar a assinatura.");
        }
    }
}
