package com.neritech.saas.common.tenancy;

import jakarta.persistence.EntityManager;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.hibernate.Session;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;

/**
 * Interceptor para extrair o ID do tenant (empresa) do cabeÃ§alho da requisiÃ§Ã£o
 * e configurÃ¡-lo no TenantContext
 */
@Component
@ConditionalOnProperty(prefix = "neritech.tenancy.web", name = "enabled", havingValue = "true", matchIfMissing = true)
public class TenantInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(TenantInterceptor.class);
    private static final String TENANT_HEADER = "X-Tenant-Id";
    private final EntityManager entityManager;
    private final UsuarioRepository usuarioRepository;

    public TenantInterceptor(EntityManager entityManager, UsuarioRepository usuarioRepository) {
        this.entityManager = entityManager;
        this.usuarioRepository = usuarioRepository;
    }

    static String uriLogavel(String requestUri) {
        return requestUri.replaceAll("(/v1/(?:propostas-orcamento|checklists/inspecoes)/publico/)[^/]+", "$1[redacted]");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        String requestURI = request.getRequestURI();
        String uriLogavel = uriLogavel(requestURI);
        log.info("TenantInterceptor processing request: {}", uriLogavel);
        log.debug("TenantInterceptor processing request: {}", uriLogavel);
        
        // O Backoffice global usa sua própria autenticação e autorização.
        boolean rotaBackoffice = requestURI.startsWith(request.getContextPath() + "/v1/backoffice/");
        if (rotaBackoffice || requestURI.contains("/public/") || requestURI.contains("/checklists/inspecoes/publico/") || requestURI.contains("/propostas-orcamento/publico/") || requestURI.contains("/error") || requestURI.contains("/auth/") || requestURI.contains("/usuarios/me") || requestURI.contains("/logo")) {
            log.info("Public, Auth or Error request detected, skipping tenant check and filter: {}", uriLogavel);
            return true;
        }

        String tenantHeader = request.getHeader(TENANT_HEADER);
        String tenantParam = request.getParameter("tenantId");
        String empresaParam = request.getParameter("empresaId");
        String tenantValue = null;
        String tenantSource = null;

        if (tenantHeader != null && !tenantHeader.isEmpty()) {
            tenantValue = tenantHeader;
            tenantSource = "header";
        } else if ((tenantParam != null && !tenantParam.isEmpty()) || (empresaParam != null && !empresaParam.isEmpty())) {
            tenantValue = (tenantParam != null && !tenantParam.isEmpty()) ? tenantParam : empresaParam;
            tenantSource = (tenantParam != null && !tenantParam.isEmpty()) ? "param" : "empresaParam";
            if ("param".equals(tenantSource)) {
                log.warn("Missing X-Tenant-Id header for request: {}. Using tenantId from query param.", uriLogavel);
            } else {
                log.warn("Missing X-Tenant-Id header for request: {}. Using empresaId from query param.", uriLogavel);
            }
        } else {
            Long currentFromJwt = TenantContext.getCurrentTenant();
            if (currentFromJwt != null) {
                tenantValue = currentFromJwt.toString();
                tenantSource = "jwt";
                log.info("Resolved tenant from JWT claims for request: {}", uriLogavel);
            } else {
                log.warn("Missing X-Tenant-Id header for request: {}", uriLogavel);
                response.sendError(HttpStatus.BAD_REQUEST.value(), "Cabeçalho X-Tenant-Id é obrigatório (ou informe ?tenantId=..., ou use JWT com empresaId)");
                return false;
            }
        }

        try {
            Long tenantId = Long.parseLong(tenantValue);
            log.debug("Resolved tenantId={} from {}", tenantId, tenantSource);
            // Nunca confiar em um tenant informado pelo cliente quando o JWT
            // ja estabeleceu a empresa autenticada para esta requisicao.
            Long authenticatedTenant = TenantContext.getCurrentTenant();
            if (authenticatedTenant != null && !authenticatedTenant.equals(tenantId)) {
                response.sendError(HttpStatus.FORBIDDEN.value(), "Empresa informada difere da sessao autenticada");
                return false;
            }
            TenantContext.setCurrentTenant(tenantId);

            // Habilita o filtro Hibernate para isolar por id_empresa
            Session session = entityManager.unwrap(Session.class);
            session.enableFilter("tenantFilter")
                   .setParameter("tenantId", tenantId);

            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            // Para /usuarios/me não validamos se o usuário pertence ao tenant
            // pois esse endpoint é usado justamente para descobrir o tenant do usuário
            boolean skipTenantUserValidation = requestURI.contains("/usuarios/me");
            if (!skipTenantUserValidation && auth != null && auth.isAuthenticated()) {
                String username = auth.getName();
                usuarioRepository.findByEmailIgnoreCase(username).ifPresent(usuario -> {
                    if (usuario.getEmpresaId() == null || !usuario.getEmpresaId().equals(tenantId)) {
                        try {
                            response.sendError(HttpStatus.FORBIDDEN.value(), "Usuário não pertence à empresa informada");
                        } catch (Exception ignored) {}
                    }
                });
                if (response.isCommitted()) {
                    return false;
                }
            }

            return true;
        } catch (NumberFormatException e) {
            response.sendError(HttpStatus.BAD_REQUEST.value(), "Valor invÃ¡lido para X-Tenant-Id");
            return false;
        }
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        // Limpa o contexto do tenant apÃ³s a conclusÃ£o da requisiÃ§Ã£o
        TenantContext.clear();
    }
}
