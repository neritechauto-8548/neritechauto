package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeEmpresaResumo(long id, String nomeFantasia, String razaoSocial, String documento,
                                      String email, String telefone, boolean habilitada,
                                      LocalDateTime cadastradaEm) {}
