package com.neritech.saas.common.audit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;

class AuditorAwareImplTest {
    private final AuditorAwareImpl auditorAware = new AuditorAwareImpl();

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void returnsUserIdFromValidatedSessionDetails() {
        var authentication = new UsernamePasswordAuthenticationToken("qa.user@example.test", null, List.of());
        authentication.setDetails(new AuthenticatedActor(22L));
        SecurityContextHolder.getContext().setAuthentication(authentication);

        assertEquals(Optional.of(22L), auditorAware.getCurrentAuditor());
    }

    @Test
    void doesNotInventAnAuditorForMissingOrAnonymousAuthentication() {
        assertEquals(Optional.empty(), auditorAware.getCurrentAuditor());

        var anonymous = new AnonymousAuthenticationToken("test-key", "anonymousUser",
                List.of(new SimpleGrantedAuthority("ROLE_ANONYMOUS")));
        SecurityContextHolder.getContext().setAuthentication(anonymous);

        assertEquals(Optional.empty(), auditorAware.getCurrentAuditor());
    }

    @Test
    void doesNotInventAnAuditorWithoutValidatedUserDetails() {
        var authentication = new UsernamePasswordAuthenticationToken("qa.user@example.test", null, List.of());
        SecurityContextHolder.getContext().setAuthentication(authentication);

        assertEquals(Optional.empty(), auditorAware.getCurrentAuditor());
    }
}
