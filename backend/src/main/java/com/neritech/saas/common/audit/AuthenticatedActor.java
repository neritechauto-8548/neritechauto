package com.neritech.saas.common.audit;

/** Identidade validada pela sessão autenticada para campos de auditoria JPA. */
public record AuthenticatedActor(Long userId) {
    public AuthenticatedActor {
        if (userId == null || userId <= 0) {
            throw new IllegalArgumentException("O ID do usuário auditável deve ser positivo.");
        }
    }
}
