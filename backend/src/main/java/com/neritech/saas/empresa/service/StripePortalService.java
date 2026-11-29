package com.neritech.saas.empresa.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.stripe.exception.StripeException;
import com.stripe.model.billingportal.Session;
import com.stripe.param.billingportal.SessionCreateParams;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class StripePortalService {
    private final EmpresaRepository empresaRepository;
    private final StripeService stripe;

    @Value("${stripe.portal.return-url}") private String returnUrl;
    @Value("${stripe.portal.configuration-id:}") private String configuracaoId;

    @Transactional(readOnly = true)
    public String abrir(Long empresaId) throws StripeException {
        TenantAccess.require(empresaId);
        if (!stripe.isConfigured()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Portal de cobrança indisponível.");
        Empresa empresa = empresaRepository.findById(empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Oficina não encontrada."));
        if (empresa.getStripeCustomerId() == null || empresa.getStripeCustomerId().isBlank()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A oficina ainda não possui cadastro de cobrança.");
        }
        validarUrl();
        var params = SessionCreateParams.builder()
                .setCustomer(empresa.getStripeCustomerId())
                .setReturnUrl(returnUrl);
        if (!configuracaoId.isBlank()) params.setConfiguration(configuracaoId);
        return Session.create(params.build(), stripe.requestOptions("neritech-portal-" + UUID.randomUUID())).getUrl();
    }

    private void validarUrl() {
        try {
            java.net.URI uri = java.net.URI.create(returnUrl);
            boolean local = "http".equalsIgnoreCase(uri.getScheme())
                    && ("localhost".equalsIgnoreCase(uri.getHost()) || "127.0.0.1".equals(uri.getHost()));
            if (!("https".equalsIgnoreCase(uri.getScheme()) || local) || uri.getHost() == null
                    || uri.getRawUserInfo() != null) throw new IllegalArgumentException();
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "URL do portal de cobrança não configurada com segurança.");
        }
    }
}
