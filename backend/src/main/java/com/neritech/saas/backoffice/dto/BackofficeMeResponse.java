package com.neritech.saas.backoffice.dto;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import java.util.Set;

public record BackofficeMeResponse(long id, String nome, String email, Set<String> perfis, Set<String> permissoes) {
    public static BackofficeMeResponse de(BackofficeIdentity identidade) {
        return new BackofficeMeResponse(identidade.id(), identidade.nome(), identidade.email(), identidade.perfis(), identidade.permissoes());
    }
}
