package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeAdministradorResumo(long id, String nome, String email, String perfis,
                                             boolean ativo, boolean bloqueadoTemporariamente,
                                             int falhasLogin, LocalDateTime bloqueadoAte,
                                             LocalDateTime ultimoAcesso, long sessoesAtivas) {}
