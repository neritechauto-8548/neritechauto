package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeCatalogoFonte(String codigo, String nome, String situacaoLicenca,
                                      boolean ativo, String termosUrl, LocalDateTime avaliadaEm,
                                      String avaliador, String observacaoLicenca, int versaoLicenca) {}
