package com.neritech.saas.backoffice.security;

import java.util.Set;

public record BackofficeIdentity(long id, String email, String nome, Set<String> perfis, Set<String> permissoes) {}
